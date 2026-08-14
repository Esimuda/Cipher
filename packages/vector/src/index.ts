import type { VectorStore } from '@cipher/platform-contracts';
import { NotImplementedError } from '@cipher/platform-contracts';

export class NoopVectorStore implements VectorStore {
  async upsert(_input: {
    tenantId: string;
    collection: string;
    id: string;
    embedding: number[];
    metadata?: Record<string, string>;
  }): Promise<void> {
    throw new NotImplementedError('NoopVectorStore.upsert');
  }

  async query(_input: {
    tenantId: string;
    collection: string;
    embedding: number[];
    limit: number;
  }): Promise<readonly { id: string; score: number }[]> {
    throw new NotImplementedError('NoopVectorStore.query');
  }
}
