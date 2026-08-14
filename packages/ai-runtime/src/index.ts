export type AnalysisOperation = 'summarize' | 'ask' | 'actions' | 'compare';

export interface AiRuntimeConfig {
  provider?: string;
  apiKey?: string;
  model?: string;
  baseUrl?: string;
}

export interface AnalyzeInput {
  operation: AnalysisOperation;
  text: string;
  question?: string;
  textB?: string;
  maxWords?: number;
}

export interface AnalyzeOutput {
  result: string;
  actionItems?: string[];
  mode: 'provider' | 'local';
  provider: string;
  model: string;
  confidentialHint: string;
}

function localSummarize(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const excerpt = words.slice(0, maxWords).join(' ');
  return `Summary (${Math.min(words.length, maxWords)} words of ${words.length}): ${excerpt}`;
}

function localAsk(text: string, question: string): string {
  const lower = text.toLowerCase();
  for (const token of question.toLowerCase().split(/\s+/)) {
    const clean = token.replace(/[?,.!'"]/g, '');
    if (clean.length < 4) continue;
    const idx = lower.indexOf(clean);
    if (idx >= 0) {
      return `Related excerpt for "${question}": ${text.slice(idx, Math.min(text.length, idx + 220)).trim()}`;
    }
  }
  return `No direct match for "${question}". Document length: ${text.length} characters.`;
}

function localActions(text: string): { result: string; actionItems: string[] } {
  const actionItems: string[] = [];
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    const lower = trimmed.toLowerCase();
    if (
      lower.startsWith('- [ ]') ||
      lower.startsWith('* [ ]') ||
      lower.includes('shall ') ||
      lower.includes('must ') ||
      lower.startsWith('action:')
    ) {
      actionItems.push(trimmed);
    }
    if (actionItems.length >= 5) break;
  }
  if (actionItems.length === 0) {
    actionItems.push('Review document obligations and deadlines.');
    actionItems.push('Confirm parties, governing law, and termination terms.');
    actionItems.push('Flag any indemnity or liability caps for counsel.');
  }
  return { result: actionItems.join('\n'), actionItems };
}

function localCompare(textA: string, textB: string): string {
  const wa = textA.trim().split(/\s+/).filter(Boolean).length;
  const wb = textB.trim().split(/\s+/).filter(Boolean).length;
  const shared = new Set(
    textA
      .toLowerCase()
      .split(/\W+/)
      .filter((t) => t.length > 4),
  );
  let overlap = 0;
  for (const token of textB
    .toLowerCase()
    .split(/\W+/)
    .filter((t) => t.length > 4)) {
    if (shared.has(token)) overlap += 1;
  }
  return `Document A ~${wa} words; Document B ~${wb} words. Lexical overlap tokens: ${overlap}. Review payment, termination, and liability sections side-by-side.`;
}

function buildPrompt(input: AnalyzeInput): string {
  switch (input.operation) {
    case 'summarize':
      return `Summarize the following confidential document in at most ${input.maxWords ?? 120} words.\n\n${input.text}`;
    case 'ask':
      return `Answer the question using only the document.\nQuestion: ${input.question ?? ''}\n\nDocument:\n${input.text}`;
    case 'actions':
      return `Extract concrete action items, obligations, and deadlines from this document as a short bullet list.\n\n${input.text}`;
    case 'compare':
      return `Compare these two documents. Highlight material differences in obligations, payments, and termination.\n\nDocument A:\n${input.text}\n\nDocument B:\n${input.textB ?? ''}`;
    default:
      return input.text;
  }
}

/**
 * Single-provider AI adapter for Cipher MVP.
 * Prefer calling from TEE / trusted runtime; API may use local mode for demos.
 */
export class AiRuntime {
  private readonly provider: string;
  private readonly apiKey: string | undefined;
  private readonly model: string;
  private readonly baseUrl: string;

  constructor(config: AiRuntimeConfig = {}) {
    this.provider = config.provider ?? 'openai';
    this.apiKey = config.apiKey;
    this.model = config.model ?? 'gpt-4o-mini';
    this.baseUrl = (config.baseUrl ?? 'https://api.openai.com/v1').replace(/\/$/, '');
  }

  async routeModel(_modelId: string): Promise<{ runtime: string }> {
    return { runtime: this.apiKey ? this.provider : 'local' };
  }

  async analyze(input: AnalyzeInput): Promise<AnalyzeOutput> {
    if (!input.text.trim()) {
      throw new Error('text is required');
    }
    if (input.operation === 'ask' && !input.question?.trim()) {
      throw new Error('question is required for ask');
    }
    if (input.operation === 'compare' && !input.textB?.trim()) {
      throw new Error('textB is required for compare');
    }

    const allowExternalLlm =
      process.env.CIPHER_ALLOW_EXTERNAL_LLM === '1' ||
      process.env.CIPHER_ALLOW_EXTERNAL_LLM === 'true';
    if (this.apiKey && allowExternalLlm) {
      const result = await this.callProvider(buildPrompt(input));
      return {
        result,
        mode: 'provider',
        provider: this.provider,
        model: this.model,
        confidentialHint:
          'Provider call should execute inside the attested FCC TEE so Cipher control plane never needs the model key path for plaintext.',
      };
    }

    return this.localAnalyze(input);
  }

  private localAnalyze(input: AnalyzeInput): AnalyzeOutput {
    const base = {
      mode: 'local' as const,
      provider: 'cipher-local',
      model: 'heuristic-v1',
      confidentialHint:
        'Local heuristic used because AI_API_KEY is unset. FCC path still attests execution when instructions hit the TEE.',
    };
    switch (input.operation) {
      case 'summarize':
        return { ...base, result: localSummarize(input.text, input.maxWords ?? 80) };
      case 'ask':
        return { ...base, result: localAsk(input.text, input.question ?? '') };
      case 'actions': {
        const actions = localActions(input.text);
        return { ...base, result: actions.result, actionItems: actions.actionItems };
      }
      case 'compare':
        return { ...base, result: localCompare(input.text, input.textB ?? '') };
      default:
        return { ...base, result: input.text.slice(0, 200) };
    }
  }

  private async callProvider(prompt: string): Promise<string> {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        temperature: 0.2,
        messages: [
          {
            role: 'system',
            content:
              'You are Cipher, a confidential document analyst. Be concise, factual, and avoid inventing clauses.',
          },
          { role: 'user', content: prompt },
        ],
      }),
    });
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`AI provider error ${response.status}: ${body.slice(0, 300)}`);
    }
    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content?.trim();
    if (!content) throw new Error('AI provider returned empty content');
    return content;
  }
}
