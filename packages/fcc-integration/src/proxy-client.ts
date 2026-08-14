export interface FccProxyInfo {
  raw: unknown;
  reachable: boolean;
}

export interface FccActionResult {
  /** Raw JSON from the extension proxy. */
  raw: unknown;
  status?: number;
  data?: unknown;
  log?: string;
}

export interface FccProxyClientOptions {
  baseUrl: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/**
 * HTTP client for the Flare FCC extension proxy (public interface to the TEE).
 * @see https://dev.flare.network/fcc/guides/getting-started
 */
export class FccProxyClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: FccProxyClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, '');
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 8_000;
  }

  async getInfo(): Promise<FccProxyInfo> {
    const raw = await this.getJson('/info');
    return { raw, reachable: true };
  }

  /**
   * Poll once for an instruction/action result.
   * Official scaffold path: `GET {proxy}/action/result/{instructionIdHex}`
   */
  async getActionResult(instructionIdHex: string): Promise<FccActionResult> {
    const id = instructionIdHex.startsWith('0x') ? instructionIdHex : `0x${instructionIdHex}`;
    if (!/^0x[a-fA-F0-9]{64}$/.test(id)) {
      throw new Error('instructionId must be a 32-byte hex string');
    }

    const raw = await this.getJson(`/action/result/${id}`);
    return normalizeActionResult(raw);
  }

  private async getJson(path: string): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method: 'GET',
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`FCC proxy ${path} returned ${response.status}`);
      }
      return (await response.json()) as unknown;
    } finally {
      clearTimeout(timer);
    }
  }
}

function normalizeActionResult(raw: unknown): FccActionResult {
  if (!raw || typeof raw !== 'object') {
    return { raw };
  }

  const record = raw as Record<string, unknown>;
  const nested =
    record.result && typeof record.result === 'object'
      ? (record.result as Record<string, unknown>)
      : record;

  return {
    raw,
    status: typeof nested.status === 'number' ? nested.status : undefined,
    data: nested.data,
    log: typeof nested.log === 'string' ? nested.log : undefined,
  };
}
