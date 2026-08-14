import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import {
  FCC_FORBIDDEN_PLAINTEXT_FIELDS,
  FCC_OP_COMMANDS,
  type FccDocMessage,
} from '@cipher/fcc-integration';
import { requireAuth } from '../plugins/auth-guard.js';
import { metrics } from '../lib/metrics.js';

const sealedB64 = z.string().min(16).max(96_000);

/** Job create: document ids + TEE-sealed envelope — never document plaintext (ADR 0010/0011). */
const createJobBody = z
  .object({
    documentId: z.string().min(1),
    command: z.enum(['summarize', 'ask', 'actions', 'compare']),
    sealedPayloadB64: sealedB64,
    sealedPayloadB64B: sealedB64.optional(),
    question: z.string().min(1).optional(),
    documentIdB: z.string().min(1).optional(),
    maxWords: z.number().int().positive().max(400).optional(),
  })
  .strict();

const instructionBody = z.object({
  instructionId: z.string().regex(/^0x[a-fA-F0-9]{64}$/),
});

function plaintextFieldInBody(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  for (const field of FCC_FORBIDDEN_PLAINTEXT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      return field;
    }
  }
  return null;
}

function commandToFcc(command: z.infer<typeof createJobBody>['command']): string {
  switch (command) {
    case 'summarize':
      return FCC_OP_COMMANDS.SUMMARIZE;
    case 'ask':
      return FCC_OP_COMMANDS.ASK;
    case 'actions':
      return FCC_OP_COMMANDS.ACTIONS;
    case 'compare':
      return FCC_OP_COMMANDS.COMPARE;
    default:
      return FCC_OP_COMMANDS.SUMMARIZE;
  }
}

function decodeFccData(data: unknown): unknown {
  if (typeof data !== 'string') return data;
  const hex = data.startsWith('0x') ? data.slice(2) : data;
  if (/^[0-9a-fA-F]+$/.test(hex) && hex.length % 2 === 0) {
    try {
      const json = Buffer.from(hex, 'hex').toString('utf8');
      return JSON.parse(json);
    } catch {
      return data;
    }
  }
  try {
    return JSON.parse(data);
  } catch {
    return data;
  }
}

export const jobRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', requireAuth);

  app.get('/v1/jobs', async (request, reply) => {
    if (!request.auth) return reply.status(401).send({ error: 'unauthorized' });
    const jobs = await app.jobService.listForOwner(request.auth.subjectId);
    return { jobs };
  });

  app.get('/v1/jobs/:jobId', async (request, reply) => {
    if (!request.auth) return reply.status(401).send({ error: 'unauthorized' });
    const params = z.object({ jobId: z.string().min(1) }).safeParse(request.params);
    if (!params.success) {
      return reply.status(400).send({ error: 'invalid_request', details: params.error.flatten() });
    }
    const job = await app.jobService.getForOwner(params.data.jobId, request.auth.subjectId);
    if (!job) return reply.status(404).send({ error: 'not_found' });

    let fccResult: unknown = null;
    if (job.instructionId && app.env.FCC_EXT_PROXY_URL) {
      try {
        fccResult = await app.fccService.getActionResult(job.instructionId);
      } catch {
        fccResult = null;
      }
    }

    return {
      job,
      result: job.resultJson ? JSON.parse(job.resultJson) : null,
      attestation: {
        instructionId: job.instructionId,
        inputCommitment: job.inputCommitment,
        outputCommitment: job.outputCommitment,
        fccResult,
        flare: {
          path: 'CipherInstructionSender → TeeExtensionRegistry → attested TEE → proxy ActionResult',
          docs: 'https://dev.flare.network/fcc/overview',
        },
      },
      trust: {
        plaintextToApi: false,
        instructionPayload: 'blobRef+sealedPayloadB64',
        demoLocalAnalysis: app.env.DEMO_LOCAL_ANALYSIS,
        teeCodeHash: app.env.FCC_TEE_CODE_HASH ?? null,
        fccMaturity: {
          network: app.env.FLARE_NETWORK,
          productionMainnet: false,
          disclaimer:
            app.env.FLARE_NETWORK === 'flare'
              ? 'Flare mainnet FCC maturity still depends on Flare network readiness — verify before treating results as production-grade.'
              : 'Cipher FCC path currently targets Coston2 / non-mainnet. Do not treat testnet attestation as finished mainnet product maturity.',
        },
        adr: ['0010', '0011', '0012', '0013', '0014'],
      },
    };
  });

  app.post('/v1/jobs', async (request, reply) => {
    if (!request.auth) return reply.status(401).send({ error: 'unauthorized', requestId: request.requestId });

    const forbidden = plaintextFieldInBody(request.body);
    if (forbidden) {
      return reply.status(400).send({
        error: 'plaintext_forbidden',
        message: `Field "${forbidden}" is not allowed. Jobs accept sealedPayloadB64 only (ADR 0010/0011).`,
        requestId: request.requestId,
      });
    }

    const parsed = createJobBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'invalid_request',
        details: parsed.error.flatten(),
        requestId: request.requestId,
      });
    }
    if (parsed.data.command === 'ask' && !parsed.data.question) {
      return reply.status(400).send({
        error: 'invalid_request',
        message: 'question required for ask',
        requestId: request.requestId,
      });
    }
    if (parsed.data.command === 'compare') {
      if (!parsed.data.documentIdB || !parsed.data.sealedPayloadB64B) {
        return reply.status(400).send({
          error: 'invalid_request',
          message: 'documentIdB and sealedPayloadB64B required for compare',
          requestId: request.requestId,
        });
      }
    }

    const idempotencyHeader = request.headers['idempotency-key'];
    const idempotencyKey =
      typeof idempotencyHeader === 'string' && idempotencyHeader.trim().length > 0
        ? idempotencyHeader.trim().slice(0, 128)
        : undefined;

    if (idempotencyKey) {
      const existing = await app.jobService.findByIdempotencyKey(
        request.auth.subjectId,
        idempotencyKey,
      );
      if (existing) {
        metrics.recordJobCreated(true);
        return {
          job: existing,
          prepared: null,
          prepareError: null,
          result: existing.resultJson ? JSON.parse(existing.resultJson) : null,
          idempotent: true,
          trust: {
            plaintextToApi: false,
            instructionPayload: 'blobRef+sealedPayloadB64',
            note: 'Idempotent replay — returned existing job for Idempotency-Key.',
            adr: ['0010', '0011', '0014'],
          },
        };
      }
    }

    const doc = await app.vaultService.getDocument(parsed.data.documentId, request.auth.subjectId);
    if (!doc) {
      return reply.status(404).send({ error: 'document_not_found', requestId: request.requestId });
    }

    let docB: typeof doc | null = null;
    if (parsed.data.documentIdB) {
      docB = await app.vaultService.getDocument(parsed.data.documentIdB, request.auth.subjectId);
      if (!docB) {
        return reply.status(404).send({ error: 'document_b_not_found', requestId: request.requestId });
      }
    }

    const dayStart = new Date();
    dayStart.setUTCHours(0, 0, 0, 0);
    const jobsToday = await app.jobService.countJobsSince(request.auth.subjectId, dayStart);
    if (jobsToday >= app.env.JOBS_MAX_PER_DAY) {
      return reply.status(429).send({
        error: 'job_quota',
        message: `job_quota: max ${app.env.JOBS_MAX_PER_DAY} analysis jobs per UTC day`,
        requestId: request.requestId,
      });
    }

    const job = await app.jobService.createAnalysis({
      ownerId: request.auth.subjectId,
      documentId: doc.id,
      command: parsed.data.command,
      inputCommitment: doc.commitment,
      idempotencyKey,
    });
    metrics.recordJobCreated(false);

    const fccCommand = commandToFcc(parsed.data.command);
    let message: FccDocMessage;
    switch (parsed.data.command) {
      case 'summarize':
        message = {
          command: FCC_OP_COMMANDS.SUMMARIZE,
          body: {
            jobId: job.id,
            documentCommitment: doc.commitment,
            blobRef: doc.blobRef,
            sealedPayloadB64: parsed.data.sealedPayloadB64,
            maxWords: parsed.data.maxWords,
          },
        };
        break;
      case 'ask':
        message = {
          command: FCC_OP_COMMANDS.ASK,
          body: {
            jobId: job.id,
            documentCommitment: doc.commitment,
            blobRef: doc.blobRef,
            sealedPayloadB64: parsed.data.sealedPayloadB64,
            question: parsed.data.question!,
          },
        };
        break;
      case 'actions':
        message = {
          command: FCC_OP_COMMANDS.ACTIONS,
          body: {
            jobId: job.id,
            documentCommitment: doc.commitment,
            blobRef: doc.blobRef,
            sealedPayloadB64: parsed.data.sealedPayloadB64,
          },
        };
        break;
      case 'compare':
        message = {
          command: FCC_OP_COMMANDS.COMPARE,
          body: {
            jobId: job.id,
            documentCommitmentA: doc.commitment,
            documentCommitmentB: docB!.commitment,
            blobRefA: doc.blobRef,
            blobRefB: docB!.blobRef,
            sealedPayloadB64: parsed.data.sealedPayloadB64,
            sealedPayloadB64B: parsed.data.sealedPayloadB64B!,
          },
        };
        break;
      default:
        return reply.status(400).send({ error: 'unsupported_command' });
    }

    let prepared: ReturnType<typeof app.fccService.prepare> | null = null;
    let prepareError: string | null = null;
    try {
      prepared = app.fccService.prepare(message);
    } catch (error) {
      prepareError = error instanceof Error ? error.message : String(error);
    }

    return {
      job,
      prepared,
      prepareError,
      result: null,
      trust: {
        plaintextToApi: false,
        instructionPayload: 'blobRef+sealedPayloadB64',
        note: 'Sealed envelope is opaque to the API. Broadcast prepared FCC tx, attach instructionId, then sync TEE result.',
        adr: ['0010', '0011', '0014'],
      },
      flare: {
        next:
          prepared == null
            ? 'Configure FCC_INSTRUCTION_SENDER and deploy the extension to enable on-chain attested analysis.'
            : 'Wallet broadcasts prepared tx; then POST /v1/jobs/:id/instruction with the instructionId and poll /sync.',
        opCommand: fccCommand,
      },
    };
  });

  app.post('/v1/jobs/:jobId/instruction', async (request, reply) => {
    if (!request.auth) return reply.status(401).send({ error: 'unauthorized', requestId: request.requestId });
    const params = z.object({ jobId: z.string().min(1) }).safeParse(request.params);
    const body = instructionBody.safeParse(request.body);
    if (!params.success || !body.success) {
      return reply.status(400).send({ error: 'invalid_request', requestId: request.requestId });
    }
    const existing = await app.jobService.getForOwner(params.data.jobId, request.auth.subjectId);
    if (!existing) return reply.status(404).send({ error: 'not_found', requestId: request.requestId });
    if (existing.instructionId && existing.instructionId === body.data.instructionId) {
      return { job: existing, idempotent: true };
    }
    if (existing.instructionId && existing.instructionId !== body.data.instructionId) {
      return reply.status(409).send({
        error: 'instruction_conflict',
        message: 'Job already has a different instructionId',
        requestId: request.requestId,
      });
    }
    const job = await app.jobService.markInstructionSent(params.data.jobId, body.data.instructionId);
    return { job };
  });

  app.post('/v1/jobs/:jobId/sync', async (request, reply) => {
    if (!request.auth) return reply.status(401).send({ error: 'unauthorized', requestId: request.requestId });
    const params = z.object({ jobId: z.string().min(1) }).safeParse(request.params);
    if (!params.success) {
      return reply.status(400).send({ error: 'invalid_request', requestId: request.requestId });
    }
    const job = await app.jobService.getForOwner(params.data.jobId, request.auth.subjectId);
    if (!job) return reply.status(404).send({ error: 'not_found', requestId: request.requestId });
    if (!job.instructionId) {
      return reply.status(400).send({
        error: 'missing_instruction',
        message: 'Attach instructionId first',
        requestId: request.requestId,
      });
    }

    try {
      const fccResult = await app.fccService.getActionResult(job.instructionId);
      if (fccResult.status === 1 && fccResult.data != null) {
        const decoded = decodeFccData(fccResult.data);
        const payload =
          decoded && typeof decoded === 'object'
            ? {
                ...(decoded as Record<string, unknown>),
                source: 'fcc_proxy',
                instructionId: job.instructionId,
              }
            : {
                source: 'fcc_proxy',
                instructionId: job.instructionId,
                data: decoded,
              };
        const updated = await app.jobService.markSucceeded(job.id, {
          resultJson: JSON.stringify(payload),
          outputCommitment: createHash('sha256').update(JSON.stringify(payload)).digest('hex'),
        });
        metrics.recordSync('success');
        return { job: updated, fccResult, result: payload };
      }
      if (fccResult.status === 0) {
        const updated = await app.jobService.markFailed(
          job.id,
          fccResult.log ?? 'TEE returned error',
        );
        metrics.recordSync('failed');
        return { job: updated, fccResult };
      }
      await app.jobService.markAwaitingTee(job.id);
      metrics.recordSync('pending');
      return {
        job: await app.jobService.getById(job.id),
        fccResult,
        pending: true,
        flare: {
          next: 'TEE still processing — poll /sync again (retry path). Check fee, proxy reachability, and extension logs if stuck.',
        },
      };
    } catch (error) {
      metrics.recordSync('failed');
      const message = error instanceof Error ? error.message : String(error);
      const lower = message.toLowerCase();
      let code = 'sync_failed';
      if (lower.includes('timeout') || lower.includes('abort')) code = 'proxy_timeout';
      if (lower.includes('not configured')) code = 'proxy_unconfigured';
      if (lower.includes('returned')) code = 'proxy_unreachable';
      return reply.status(502).send({
        error: code,
        message,
        requestId: request.requestId,
      });
    }
  });
};
