import type { ModelCatalog, ModelRecord } from '@cipher/platform-contracts';
import { NotImplementedError } from '@cipher/platform-contracts';

export class InMemoryModelRegistry implements ModelCatalog {
  async getById(_id: string): Promise<ModelRecord | null> {
    throw new NotImplementedError('InMemoryModelRegistry.getById');
  }

  async listActive(): Promise<readonly ModelRecord[]> {
    throw new NotImplementedError('InMemoryModelRegistry.listActive');
  }
}
