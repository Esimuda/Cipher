import type { FastifyPluginAsync } from 'fastify';
import { FccService } from '@cipher/fcc-integration';
import type { ApiEnv } from '../config/env.js';
import { metrics } from '../lib/metrics.js';

function fccMaturity(network: ApiEnv['FLARE_NETWORK']) {
  const productionMainnet = false;
  const disclaimer =
    network === 'flare'
      ? 'Flare mainnet FCC maturity still depends on Flare network readiness — verify before treating results as production-grade.'
      : 'Cipher FCC path currently targets Coston2 / non-mainnet. Do not treat testnet attestation as finished mainnet product maturity.';
  return { network, productionMainnet, disclaimer };
}

/**
 * Operator status + metrics (ADR 0013 / 0014).
 * Public — no secrets, no document content.
 */
export const opsRoutes: FastifyPluginAsync<{ env: ApiEnv }> = async (app, opts) => {
  const env = opts.env;
  const fcc = new FccService({
    rpcUrl: env.FLARE_RPC_URL,
    chainId: env.FLARE_CHAIN_ID,
    instructionSenderAddress: env.FCC_INSTRUCTION_SENDER,
    extensionId: env.FCC_EXTENSION_ID,
    extProxyUrl: env.FCC_EXT_PROXY_URL,
  });

  app.get('/v1/ops/status', async () => {
    let database: 'up' | 'down' | 'unconfigured' = 'unconfigured';
    let ready: 'ready' | 'degraded' = 'ready';
    if ('prisma' in app && app.prisma) {
      try {
        await app.prisma.$queryRaw`SELECT 1`;
        database = 'up';
      } catch {
        database = 'down';
        ready = 'degraded';
      }
    }

    const sealMode = env.FCC_SEAL_PUBLIC_KEY_SPKI_B64
      ? 'rsa-oaep-sha256'
      : env.ALLOW_DEV_INLINE_SEAL || env.NODE_ENV === 'development'
        ? 'dev-inline'
        : 'unconfigured';

    const fccConfigured = Boolean(
      env.FCC_INSTRUCTION_SENDER && env.FCC_EXT_PROXY_URL && env.FCC_EXTENSION_ID,
    );

    let proxy: Awaited<ReturnType<FccService['getProxyStatus']>>;
    try {
      proxy = await fcc.getProxyStatus();
    } catch (error) {
      proxy = {
        configured: fccConfigured,
        reachable: false,
        extensionId: env.FCC_EXTENSION_ID,
        instructionSender: env.FCC_INSTRUCTION_SENDER,
        error: error instanceof Error ? error.message : String(error),
      };
    }

    return {
      service: 'cipher-api',
      health: 'ok',
      ready,
      database,
      webOrigin: env.CIPHER_WEB_URL,
      quotas: {
        maxVaultsPerUser: env.VAULT_MAX_VAULTS_PER_USER,
        maxDocumentsPerVault: env.VAULT_MAX_DOCUMENTS_PER_VAULT,
        maxDocumentBytes: env.VAULT_MAX_DOCUMENT_BYTES,
        jobsMaxPerDay: env.JOBS_MAX_PER_DAY,
      },
      fcc: {
        network: env.FLARE_NETWORK,
        chainId: env.FLARE_CHAIN_ID,
        configured: fccConfigured,
        sealMode,
        teeCodeHash: env.FCC_TEE_CODE_HASH ?? null,
        maturity: fccMaturity(env.FLARE_NETWORK),
        instructionSender: env.FCC_INSTRUCTION_SENDER ?? null,
        extensionId: env.FCC_EXTENSION_ID ?? null,
        proxyUrl: env.FCC_EXT_PROXY_URL ?? null,
        proxy,
      },
      trust: {
        plaintextToApi: false,
        demoLocalAnalysis: env.DEMO_LOCAL_ANALYSIS,
        adr: ['0010', '0011', '0012', '0013', '0014'],
      },
    };
  });

  app.get('/v1/ops/metrics', async () => {
    let jobsByStatus: Record<string, number> = {};
    if ('jobService' in app && app.jobService) {
      try {
        jobsByStatus = await app.jobService.countByStatus();
      } catch {
        jobsByStatus = {};
      }
    }
    return {
      ...metrics.snapshot(),
      jobsByStatus,
      limits: {
        rateLimitMax: env.RATE_LIMIT_MAX,
        rateLimitWindowMs: env.RATE_LIMIT_WINDOW_MS,
        authRateLimitMax: env.AUTH_RATE_LIMIT_MAX,
        bodyLimitBytes: env.BODY_LIMIT_BYTES,
      },
    };
  });
};
