import type { PrismaClient } from '@cipher/db';
import type { JobRecord, JobRunner } from '@cipher/platform-contracts';

export type AnalysisCommand = 'summarize' | 'ask' | 'actions' | 'compare';

export interface CipherJobRecord extends JobRecord {
  command: AnalysisCommand;
  documentId: string | null;
  instructionId: string | null;
  resultJson: string | null;
  errorMessage: string | null;
  idempotencyKey: string | null;
}

const DEFAULT_MODEL_SLUG = 'cipher-doc-tee';

function mapJob(row: {
  id: string;
  ownerId: string;
  modelId: string;
  documentId: string | null;
  command: string;
  status: string;
  inputCommitment: string | null;
  outputCommitment: string | null;
  instructionId: string | null;
  resultJson: string | null;
  errorMessage: string | null;
  idempotencyKey: string | null;
  createdAt: Date;
  updatedAt: Date;
}): CipherJobRecord {
  return {
    id: row.id,
    ownerId: row.ownerId,
    modelId: row.modelId,
    documentId: row.documentId,
    command: row.command as AnalysisCommand,
    status: row.status as JobRecord['status'],
    inputCommitment: row.inputCommitment,
    outputCommitment: row.outputCommitment,
    instructionId: row.instructionId,
    resultJson: row.resultJson,
    errorMessage: row.errorMessage,
    idempotencyKey: row.idempotencyKey,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export class JobService implements JobRunner {
  constructor(private readonly db: PrismaClient) {}

  async ensureDefaultModel(): Promise<{ id: string; slug: string }> {
    const existing = await this.db.model.findUnique({ where: { slug: DEFAULT_MODEL_SLUG } });
    if (existing) return { id: existing.id, slug: existing.slug };
    const created = await this.db.model.create({
      data: {
        slug: DEFAULT_MODEL_SLUG,
        name: 'Cipher Document TEE',
        tier: 'cpu',
        teeRequired: true,
        status: 'active',
      },
    });
    return { id: created.id, slug: created.slug };
  }

  async create(input: {
    ownerId: string;
    modelId: string;
    inputCommitment: string;
  }): Promise<JobRecord> {
    const job = await this.createAnalysis({
      ownerId: input.ownerId,
      modelId: input.modelId,
      inputCommitment: input.inputCommitment,
      command: 'summarize',
    });
    return job;
  }

  async createAnalysis(input: {
    ownerId: string;
    modelId?: string;
    documentId?: string;
    command: AnalysisCommand;
    inputCommitment: string;
    idempotencyKey?: string;
  }): Promise<CipherJobRecord> {
    const modelId = input.modelId ?? (await this.ensureDefaultModel()).id;
    const row = await this.db.job.create({
      data: {
        ownerId: input.ownerId,
        modelId,
        documentId: input.documentId,
        command: input.command,
        status: 'prepared',
        inputCommitment: input.inputCommitment,
        idempotencyKey: input.idempotencyKey,
      },
    });
    return mapJob(row);
  }

  async findByIdempotencyKey(
    ownerId: string,
    idempotencyKey: string,
  ): Promise<CipherJobRecord | null> {
    const row = await this.db.job.findFirst({
      where: { ownerId, idempotencyKey },
    });
    return row ? mapJob(row) : null;
  }

  async countByStatus(): Promise<Record<string, number>> {
    const rows = await this.db.job.groupBy({
      by: ['status'],
      _count: { _all: true },
    });
    const out: Record<string, number> = {};
    for (const row of rows) {
      out[row.status] = row._count._all;
    }
    return out;
  }

  async markPrepared(id: string): Promise<CipherJobRecord> {
    const row = await this.db.job.update({
      where: { id },
      data: { status: 'prepared' },
    });
    return mapJob(row);
  }

  async markAwaitingTee(id: string): Promise<CipherJobRecord> {
    const row = await this.db.job.update({
      where: { id },
      data: { status: 'awaiting_tee' },
    });
    return mapJob(row);
  }

  async getById(id: string): Promise<CipherJobRecord | null> {
    const row = await this.db.job.findUnique({ where: { id } });
    return row ? mapJob(row) : null;
  }

  async getForOwner(id: string, ownerId: string): Promise<CipherJobRecord | null> {
    const row = await this.db.job.findFirst({ where: { id, ownerId } });
    return row ? mapJob(row) : null;
  }

  async listForOwner(ownerId: string, limit = 20): Promise<CipherJobRecord[]> {
    const rows = await this.db.job.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return rows.map(mapJob);
  }

  async markInstructionSent(id: string, instructionId: string): Promise<CipherJobRecord> {
    const row = await this.db.job.update({
      where: { id },
      data: { status: 'awaiting_tee', instructionId },
    });
    return mapJob(row);
  }

  async markRunning(id: string): Promise<CipherJobRecord> {
    const row = await this.db.job.update({
      where: { id },
      data: { status: 'running' },
    });
    return mapJob(row);
  }

  async markSucceeded(
    id: string,
    input: { resultJson: string; outputCommitment?: string },
  ): Promise<CipherJobRecord> {
    const row = await this.db.job.update({
      where: { id },
      data: {
        status: 'succeeded',
        resultJson: input.resultJson,
        outputCommitment: input.outputCommitment,
        errorMessage: null,
      },
    });
    return mapJob(row);
  }

  async markFailed(id: string, errorMessage: string): Promise<CipherJobRecord> {
    const row = await this.db.job.update({
      where: { id },
      data: { status: 'failed', errorMessage },
    });
    return mapJob(row);
  }

  async countJobsSince(ownerId: string, since: Date): Promise<number> {
    return this.db.job.count({
      where: { ownerId, createdAt: { gte: since } },
    });
  }
}
