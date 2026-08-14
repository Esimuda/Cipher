import { NotImplementedError } from '@cipher/platform-contracts';

export class NotificationService {
  async notify(_userId: string, _message: string): Promise<void> {
    throw new NotImplementedError('NotificationService.notify');
  }
}
