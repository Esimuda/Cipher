import type { EventBus } from '@cipher/platform-contracts';
import { NotImplementedError } from '@cipher/platform-contracts';

export class WebhookDispatcher implements EventBus {
  async publish(_topic: string, _payload: unknown): Promise<void> {
    throw new NotImplementedError('WebhookDispatcher.publish');
  }
}
