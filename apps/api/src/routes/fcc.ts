import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import {
  FCC_FORBIDDEN_PLAINTEXT_FIELDS,
  FCC_OP_COMMANDS,
  FccService,
  type FccDocMessage,
} from '@cipher/fcc-integration';
import type { ApiEnv } from '../config/env.js';

const sealedB64 = z.string().min(16).max(96_000);

const pingBody = z.object({
  command: z.literal(FCC_OP_COMMANDS.PING),
  nonce: z.string().min(1),
});

const summarizeBody = z.object({
  command: z.literal(FCC_OP_COMMANDS.SUMMARIZE),
  jobId: z.string().min(1),
  documentCommitment: z.string().min(1),
  blobRef: z.string().min(1),
  sealedPayloadB64: sealedB64,
  maxWords: z.number().int().positive().optional(),
});

const askBody = z.object({
  command: z.literal(FCC_OP_COMMANDS.ASK),
  jobId: z.string().min(1),
  documentCommitment: z.string().min(1),
  blobRef: z.string().min(1),
  sealedPayloadB64: sealedB64,
  question: z.string().min(1),
});

const actionsBody = z.object({
  command: z.literal(FCC_OP_COMMANDS.ACTIONS),
  jobId: z.string().min(1),
  documentCommitment: z.string().min(1),
  blobRef: z.string().min(1),
  sealedPayloadB64: sealedB64,
});

const compareBody = z.object({
  command: z.literal(FCC_OP_COMMANDS.COMPARE),
  jobId: z.string().min(1),
  documentCommitmentA: z.string().min(1),
  documentCommitmentB: z.string().min(1),
  blobRefA: z.string().min(1),
  blobRefB: z.string().min(1),
  sealedPayloadB64: sealedB64,
  sealedPayloadB64B: sealedB64,
});

const prepareBody = z.union([pingBody, summarizeBody, askBody, actionsBody, compareBody]);

function plaintextFieldInBody(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  for (const field of FCC_FORBIDDEN_PLAINTEXT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      return field;
    }
  }
  return null;
}

function toFccMessage(body: z.infer<typeof prepareBody>): FccDocMessage {
  switch (body.command) {
    case FCC_OP_COMMANDS.PING:
      return { command: body.command, body: { nonce: body.nonce } };
    case FCC_OP_COMMANDS.SUMMARIZE:
      return {
        command: body.command,
        body: {
          jobId: body.jobId,
          documentCommitment: body.documentCommitment,
          blobRef: body.blobRef,
          sealedPayloadB64: body.sealedPayloadB64,
          maxWords: body.maxWords,
        },
      };
    case FCC_OP_COMMANDS.ASK:
      return {
        command: body.command,
        body: {
          jobId: body.jobId,
          documentCommitment: body.documentCommitment,
          blobRef: body.blobRef,
          sealedPayloadB64: body.sealedPayloadB64,
          question: body.question,
        },
      };
    case FCC_OP_COMMANDS.ACTIONS:
      return {
        command: body.command,
        body: {
          jobId: body.jobId,
          documentCommitment: body.documentCommitment,
          blobRef: body.blobRef,
          sealedPayloadB64: body.sealedPayloadB64,
        },
      };
    case FCC_OP_COMMANDS.COMPARE:
      return {
        command: body.command,
        body: {
          jobId: body.jobId,
          documentCommitmentA: body.documentCommitmentA,
          documentCommitmentB: body.documentCommitmentB,
          blobRefA: body.blobRefA,
          blobRefB: body.blobRefB,
          sealedPayloadB64: body.sealedPayloadB64,
          sealedPayloadB64B: body.sealedPayloadB64B,
        },
      };
    default: {
      const _exhaustive: never = body;
      throw new Error(`Unsupported body: ${JSON.stringify(_exhaustive)}`);
    }
  }
}

export const fccRoutes: FastifyPluginAsync<{ env: ApiEnv }> = async (app, opts) => {
  const fcc = new FccService({
    rpcUrl: opts.env.FLARE_RPC_URL,
    chainId: opts.env.FLARE_CHAIN_ID,
    instructionSenderAddress: opts.env.FCC_INSTRUCTION_SENDER,
    extensionId: opts.env.FCC_EXTENSION_ID,
    extProxyUrl: opts.env.FCC_EXT_PROXY_URL,
  });

  app.get('/v1/fcc/status', async () => {
    const status = await fcc.getProxyStatus();
    const sealMode = opts.env.FCC_SEAL_PUBLIC_KEY_SPKI_B64
      ? 'rsa-oaep-sha256'
      : opts.env.ALLOW_DEV_INLINE_SEAL || opts.env.NODE_ENV === 'development'
        ? 'dev-inline'
        : 'unconfigured';
    return {
      network: opts.env.FLARE_NETWORK,
      chainId: opts.env.FLARE_CHAIN_ID,
      rpcUrl: opts.env.FLARE_RPC_URL,
      trust: {
        plaintextToApi: false,
        instructionPayload: 'blobRef+sealedPayloadB64',
        demoLocalAnalysis: opts.env.DEMO_LOCAL_ANALYSIS,
        sealMode,
        adr: ['0010', '0011', '0012', '0013'],
        note:
          opts.env.DEMO_LOCAL_ANALYSIS
            ? 'DEMO_LOCAL_ANALYSIS is enabled — treat this deployment as non-production.'
            : 'Production trust mode: Cipher API rejects document plaintext; TEE unseals analysis envelopes.',
      },
      flare: {
        integration: 'Flare Confidential Compute (FCC)',
        docs: 'https://dev.flare.network/fcc/overview',
        why: 'Document analysis runs in an attested TEE via TeeExtensionRegistry; Cipher API does not need plaintext for the confidential path.',
      },
      ...status,
    };
  });

  app.get('/v1/fcc/seal-info', async (_request, reply) => {
    if (opts.env.FCC_SEAL_PUBLIC_KEY_SPKI_B64) {
      return {
        mode: 'rsa-oaep-sha256' as const,
        publicKeySpkiB64: opts.env.FCC_SEAL_PUBLIC_KEY_SPKI_B64,
        alg: 'aes-256-gcm+rsa-oaep-sha256',
        adr: '0011',
      };
    }
    if (opts.env.ALLOW_DEV_INLINE_SEAL || opts.env.NODE_ENV === 'development') {
      return {
        mode: 'dev-inline' as const,
        alg: 'aes-256-gcm+inline-dek',
        warning: 'Dev inline seal — TEE must set CIPHER_TEE_DEV_UNSEAL=true. Not for real documents.',
        adr: '0011',
      };
    }
    return reply.status(503).send({
      error: 'seal_unconfigured',
      message: 'Set FCC_SEAL_PUBLIC_KEY_SPKI_B64 (see scripts/generate-tee-seal-keys.mjs)',
    });
  });

  app.post('/v1/fcc/instructions/prepare', async (request, reply) => {
    const forbidden = plaintextFieldInBody(request.body);
    if (forbidden) {
      return reply.status(400).send({
        error: 'plaintext_forbidden',
        message: `Field "${forbidden}" is not allowed on FCC prepare (ADR 0010). Use sealedPayloadB64.`,
      });
    }

    const parsed = prepareBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'invalid_request',
        details: parsed.error.flatten(),
      });
    }

    try {
      const prepared = fcc.prepare(toFccMessage(parsed.data));
      return {
        prepared,
        trust: {
          plaintextToApi: false,
          instructionPayload: 'blobRef+sealedPayloadB64',
          adr: ['0010', '0011'],
        },
        flare: {
          path: 'wallet → CipherInstructionSender → TeeExtensionRegistry → data providers → TEE → proxy result',
        },
      };
    } catch (error) {
      return reply.status(400).send({
        error: 'prepare_failed',
        message: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.get('/v1/fcc/results/:instructionId', async (request, reply) => {
    const params = z
      .object({
        instructionId: z.string().regex(/^0x[a-fA-F0-9]{64}$/, 'must be bytes32 hex'),
      })
      .safeParse(request.params);

    if (!params.success) {
      return reply.status(400).send({
        error: 'invalid_request',
        details: params.error.flatten(),
      });
    }

    try {
      const result = await fcc.getActionResult(params.data.instructionId);
      return {
        instructionId: params.data.instructionId,
        result,
        flare: {
          source: 'FCC extension proxy GET /action/result/{instructionId}',
          docs: 'https://dev.flare.network/fcc/guides/getting-started',
        },
      };
    } catch (error) {
      return reply.status(502).send({
        error: 'proxy_result_failed',
        message: error instanceof Error ? error.message : String(error),
      });
    }
  });
};
