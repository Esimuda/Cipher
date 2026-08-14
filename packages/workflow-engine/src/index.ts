import type { WorkflowDefinition, WorkflowRunner } from '@cipher/platform-contracts';
import { NotImplementedError } from '@cipher/platform-contracts';

export class LinearWorkflowRunner implements WorkflowRunner {
  async run(
    _definition: WorkflowDefinition,
    _input: Record<string, unknown>,
  ): Promise<{ runId: string }> {
    throw new NotImplementedError('LinearWorkflowRunner.run');
  }
}
