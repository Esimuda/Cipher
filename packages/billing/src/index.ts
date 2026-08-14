import { NotImplementedError } from '@cipher/platform-contracts';

export class BillingService {
  async getBalance(_ownerId: string): Promise<{ credits: number }> {
    throw new NotImplementedError('BillingService.getBalance');
  }
}
