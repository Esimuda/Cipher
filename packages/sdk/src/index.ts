import { NotImplementedError } from '@cipher/platform-contracts';

export interface CipherClientOptions {
  baseUrl: string;
  apiKey?: string;
}

/** Typed REST client stub. */
export class CipherClient {
  constructor(private readonly options: CipherClientOptions) {}

  health(): Promise<{ status: string }> {
    void this.options;
    throw new NotImplementedError('CipherClient.health');
  }
}
