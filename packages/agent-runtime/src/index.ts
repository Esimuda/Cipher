import { NotImplementedError } from '@cipher/platform-contracts';

export interface AgentSession {
  id: string;
}

export class AgentRuntime {
  async startSession(): Promise<AgentSession> {
    throw new NotImplementedError('AgentRuntime.startSession');
  }
}
