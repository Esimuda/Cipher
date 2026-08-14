import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { normalizeAddress } from '@cipher/auth';
import { requireAuth } from '../plugins/auth-guard.js';
import { metrics } from '../lib/metrics.js';

const addressBody = z.object({
  address: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
});

const verifyBody = z.object({
  address: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  message: z.string().min(1),
  signature: z.string().regex(/^0x[a-fA-F0-9]+$/),
  nonce: z.string().min(8),
});

export const authRoutes: FastifyPluginAsync = async (app) => {
  const authRateLimit = {
    config: {
      rateLimit: {
        max: app.env.AUTH_RATE_LIMIT_MAX,
        timeWindow: app.env.RATE_LIMIT_WINDOW_MS,
      },
    },
  };

  app.post('/v1/auth/nonce', authRateLimit, async (request, reply) => {
    const parsed = addressBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'invalid_request',
        details: parsed.error.flatten(),
        requestId: request.requestId,
      });
    }

    const address = normalizeAddress(parsed.data.address);
    const challenge = app.authService.createChallenge(address);
    await app.prisma.authNonce.create({
      data: {
        address,
        nonce: challenge.nonce,
        expiresAt: new Date(challenge.expiresAt),
      },
    });

    return {
      ...challenge,
      network: app.env.FLARE_NETWORK,
      chainId: app.env.FLARE_CHAIN_ID,
      flare: {
        why: 'Wallet session on Coston2 anchors vault ownership without a Web2 password.',
      },
    };
  });

  app.post('/v1/auth/verify', authRateLimit, async (request, reply) => {
    const parsed = verifyBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'invalid_request',
        details: parsed.error.flatten(),
        requestId: request.requestId,
      });
    }

    const address = normalizeAddress(parsed.data.address);
    const locked = app.authLockout.isLocked(address);
    if (locked.locked) {
      metrics.recordAuthLockout();
      return reply.status(429).send({
        error: 'auth_locked',
        message: 'Too many failed sign-in attempts. Try again later.',
        retryAfterSec: locked.retryAfterSec,
        requestId: request.requestId,
      });
    }

    const nonceRow = await app.prisma.authNonce.findUnique({ where: { nonce: parsed.data.nonce } });
    if (!nonceRow || nonceRow.consumed || nonceRow.address !== address || nonceRow.expiresAt < new Date()) {
      const after = app.authLockout.recordFailure(address);
      metrics.recordAuthFailure();
      if (after.locked) metrics.recordAuthLockout();
      return reply.status(401).send({
        error: 'invalid_nonce',
        message: 'Nonce missing, expired, or already used',
        requestId: request.requestId,
      });
    }

    const ok = await app.authService.verifySignature({
      address,
      message: parsed.data.message,
      signature: parsed.data.signature as `0x${string}`,
      expectedNonce: parsed.data.nonce,
    });
    if (!ok) {
      const after = app.authLockout.recordFailure(address);
      metrics.recordAuthFailure();
      if (after.locked) metrics.recordAuthLockout();
      return reply.status(401).send({
        error: 'invalid_signature',
        message: 'Wallet signature verification failed',
        requestId: request.requestId,
      });
    }

    app.authLockout.recordSuccess(address);

    const user = await app.prisma.user.upsert({
      where: { subject: address },
      create: { subject: address },
      update: {},
    });

    await app.prisma.authNonce.update({
      where: { id: nonceRow.id },
      data: { consumed: true, userId: user.id },
    });

    const token = app.authService.issueSession({ subjectId: user.id, address });
    return {
      token,
      user: { id: user.id, address },
      network: app.env.FLARE_NETWORK,
      chainId: app.env.FLARE_CHAIN_ID,
    };
  });

  app.get('/v1/auth/me', { preHandler: requireAuth }, async (request, reply) => {
    if (!request.auth) return reply.status(401).send({ error: 'unauthorized', requestId: request.requestId });
    const backup = await app.vaultKeyService.getBackup(request.auth.subjectId);
    return {
      user: { id: request.auth.subjectId, address: request.auth.address },
      vaultKey: { configured: backup != null, version: backup?.version ?? 0 },
      quotas: {
        maxVaultsPerUser: app.env.VAULT_MAX_VAULTS_PER_USER,
        maxDocumentsPerVault: app.env.VAULT_MAX_DOCUMENTS_PER_VAULT,
        maxDocumentBytes: app.env.VAULT_MAX_DOCUMENT_BYTES,
        jobsMaxPerDay: app.env.JOBS_MAX_PER_DAY,
      },
      network: app.env.FLARE_NETWORK,
      chainId: app.env.FLARE_CHAIN_ID,
    };
  });

  app.get('/v1/vault-key', { preHandler: requireAuth }, async (request, reply) => {
    if (!request.auth) return reply.status(401).send({ error: 'unauthorized', requestId: request.requestId });
    const backup = await app.vaultKeyService.getBackup(request.auth.subjectId);
    if (!backup) return reply.status(404).send({ error: 'not_found', requestId: request.requestId });
    return {
      backup,
      trust: {
        plaintextToApi: false,
        note: 'Opaque vault-key backup only. Client unwraps with wallet unlock signature (ADR 0012).',
      },
    };
  });

  app.put('/v1/vault-key', { preHandler: requireAuth }, async (request, reply) => {
    if (!request.auth) return reply.status(401).send({ error: 'unauthorized', requestId: request.requestId });
    const body = z
      .object({
        wrappedHex: z.string().regex(/^[0-9a-fA-F]+$/),
        ivHex: z.string().regex(/^[0-9a-fA-F]{24}$/),
        saltHex: z.string().regex(/^[0-9a-fA-F]{32}$/),
        version: z.number().int().positive().optional(),
      })
      .safeParse(request.body);
    if (!body.success) {
      return reply.status(400).send({
        error: 'invalid_request',
        details: body.error.flatten(),
        requestId: request.requestId,
      });
    }
    try {
      // Zod output is structurally guaranteed after safeParse success; assert for
      // toolchain differences (Vercel/tsc) that widen fields to optional.
      const data = body.data as {
        wrappedHex: string;
        ivHex: string;
        saltHex: string;
        version?: number;
      };
      const backup = await app.vaultKeyService.putBackup(request.auth.subjectId, data);
      return { backup };
    } catch (error) {
      return reply.status(400).send({
        error: 'vault_key_put_failed',
        message: error instanceof Error ? error.message : String(error),
        requestId: request.requestId,
      });
    }
  });
};
