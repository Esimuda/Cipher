/**
 * Synchronous local analysis helpers for the TEE TypeScript extension.
 * Provider-backed analysis for the product demo runs via `@cipher/ai-runtime` on the API
 * (and can be wired into an async TEE path later). Handlers stay sync to match the framework.
 */

export type TeeOperation = "summarize" | "ask" | "actions" | "compare";

export interface TeeAnalyzeInput {
  operation: TeeOperation;
  text: string;
  question?: string;
  textB?: string;
  maxWords?: number;
}

export interface TeeAnalyzeOutput {
  result: string;
  actionItems?: string[];
  mode: "tee";
  provider: string;
  model: string;
}

export function analyzeLocal(input: TeeAnalyzeInput): TeeAnalyzeOutput {
  const base = {
    mode: "tee" as const,
    provider: "cipher-local",
    model: "heuristic-v1",
  };

  switch (input.operation) {
    case "summarize": {
      const maxWords = input.maxWords ?? 80;
      const words = input.text.trim().split(/\s+/).filter(Boolean);
      return {
        ...base,
        result: `Summary (${Math.min(words.length, maxWords)} words of ${words.length}): ${words
          .slice(0, maxWords)
          .join(" ")}`,
      };
    }
    case "ask": {
      const question = input.question ?? "";
      const lower = input.text.toLowerCase();
      for (const token of question.toLowerCase().split(/\s+/)) {
        const clean = token.replace(/[?,.!'"]/g, "");
        if (clean.length < 4) continue;
        const idx = lower.indexOf(clean);
        if (idx >= 0) {
          return {
            ...base,
            result: `Related excerpt for "${question}": ${input.text
              .slice(idx, Math.min(input.text.length, idx + 220))
              .trim()}`,
          };
        }
      }
      return {
        ...base,
        result: `No direct match for "${question}". Document length: ${input.text.length} characters.`,
      };
    }
    case "actions": {
      const actionItems: string[] = [];
      for (const line of input.text.split("\n")) {
        const trimmed = line.trim();
        const lower = trimmed.toLowerCase();
        if (
          lower.startsWith("- [ ]") ||
          lower.startsWith("* [ ]") ||
          lower.includes("shall ") ||
          lower.includes("must ") ||
          lower.startsWith("action:")
        ) {
          actionItems.push(trimmed);
        }
        if (actionItems.length >= 5) break;
      }
      if (actionItems.length === 0) {
        actionItems.push("Review document obligations and deadlines.");
        actionItems.push("Confirm parties, governing law, and termination terms.");
        actionItems.push("Flag any indemnity or liability caps for counsel.");
      }
      return { ...base, result: actionItems.join("\n"), actionItems };
    }
    case "compare": {
      const wa = input.text.trim().split(/\s+/).filter(Boolean).length;
      const wb = (input.textB ?? "").trim().split(/\s+/).filter(Boolean).length;
      return {
        ...base,
        result: `Document A ~${wa} words; Document B ~${wb} words. Review payment, termination, and liability sections side-by-side.`,
      };
    }
    default:
      return { ...base, result: input.text.slice(0, 200) };
  }
}
