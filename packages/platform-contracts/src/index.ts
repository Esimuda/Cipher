/**
 * Stable ports and DTOs for the Cipher Platform Layer.
 * Implementations live in feature packages; consumers depend on these contracts.
 */

export type CipherNetwork = 'coston2' | 'flare' | 'songbird' | 'coston';

export interface ModelRecord {
  id: string;
  name: string;
  tier: 'cpu' | 'gpu' | 'enterprise';
  teeRequired: boolean;
  status: 'draft' | 'active' | 'deprecated';
}

export interface JobRecord {
  id: string;
  ownerId: string;
  modelId: string;
  status:
    | 'draft'
    | 'prepared'
    | 'committed'
    | 'instruction_sent'
    | 'awaiting_tee'
    | 'running'
    | 'succeeded'
    | 'failed'
    | 'settled';
  inputCommitment: string | null;
  outputCommitment: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ModelCatalog {
  getById(id: string): Promise<ModelRecord | null>;
  listActive(): Promise<readonly ModelRecord[]>;
}

export interface JobRunner {
  create(input: {
    ownerId: string;
    modelId: string;
    inputCommitment: string;
  }): Promise<JobRecord>;
  getById(id: string): Promise<JobRecord | null>;
}

export interface VectorStore {
  upsert(input: {
    tenantId: string;
    collection: string;
    id: string;
    embedding: number[];
    metadata?: Record<string, string>;
  }): Promise<void>;
  query(input: {
    tenantId: string;
    collection: string;
    embedding: number[];
    limit: number;
  }): Promise<readonly { id: string; score: number }[]>;
}

export interface PluginHookContext {
  jobId: string;
  modelId: string;
}

export interface PluginHost {
  runBeforeJob(ctx: PluginHookContext): Promise<void>;
  runAfterJob(ctx: PluginHookContext): Promise<void>;
}

export interface WorkflowStep {
  id: string;
  type: string;
}

export interface WorkflowDefinition {
  id: string;
  steps: readonly WorkflowStep[];
}

export interface WorkflowRunner {
  run(definition: WorkflowDefinition, input: Record<string, unknown>): Promise<{ runId: string }>;
}

export interface EventBus {
  publish(topic: string, payload: unknown): Promise<void>;
}

export interface FccInstructionClient {
  sendInstruction(input: {
    opType: string;
    opCommand: string;
    message: Uint8Array;
  }): Promise<{ instructionId: string }>;
}

export class NotImplementedError extends Error {
  constructor(feature: string) {
    super(`${feature} is not implemented yet`);
    this.name = 'NotImplementedError';
  }
}
