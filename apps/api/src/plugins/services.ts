import fp from 'fastify-plugin';
import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { createPrismaClient, type PrismaClient } from '@cipher/db';
import { AuthService } from '@cipher/auth';
import { VaultKeyService, VaultService, createBlobStore } from '@cipher/vault';
import { JobService } from '@cipher/jobs';
import { AiRuntime } from '@cipher/ai-runtime';
import { FccService } from '@cipher/fcc-integration';
import type { ApiEnv } from '../config/env.js';
import { AuthLockout } from '../lib/auth-lockout.js';

declare module 'fastify' {
  interface FastifyInstance {
    env: ApiEnv;
    prisma: PrismaClient;
    authService: AuthService;
    authLockout: AuthLockout;
    vaultService: VaultService;
    vaultKeyService: VaultKeyService;
    jobService: JobService;
    aiRuntime: AiRuntime;
    fccService: FccService;
  }
}

async function registerServices(app: FastifyInstance, opts: { env: ApiEnv }): Promise<void> {
  const env = opts.env;
  app.decorate('env', env);

  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required for auth/vault/jobs routes');
  }

  const prisma = createPrismaClient(env.DATABASE_URL);
  app.decorate('prisma', prisma);
  app.addHook('onClose', async () => {
    await prisma.$disconnect();
  });

  app.decorate(
    'authService',
    new AuthService({
      sessionSecret: env.AUTH_SESSION_SECRET,
      chainId: env.FLARE_CHAIN_ID,
    }),
  );
  app.decorate(
    'authLockout',
    new AuthLockout({
      threshold: env.AUTH_LOCKOUT_THRESHOLD,
      windowMs: env.AUTH_LOCKOUT_WINDOW_MS,
      lockoutMs: env.AUTH_LOCKOUT_MS,
    }),
  );

  const blobs = createBlobStore({
    BLOB_STORAGE_DIR: env.BLOB_STORAGE_DIR,
    BLOB_STORAGE_BUCKET: env.BLOB_STORAGE_BUCKET,
    BLOB_STORAGE_ENDPOINT: env.BLOB_STORAGE_ENDPOINT,
    BLOB_STORAGE_REGION: env.BLOB_STORAGE_REGION,
    BLOB_STORAGE_ACCESS_KEY: env.BLOB_STORAGE_ACCESS_KEY,
    BLOB_STORAGE_SECRET_KEY: env.BLOB_STORAGE_SECRET_KEY,
    BLOB_STORAGE_FORCE_PATH_STYLE: env.BLOB_STORAGE_FORCE_PATH_STYLE,
    BLOB_STORAGE_PREFIX: env.BLOB_STORAGE_PREFIX,
  });
  app.decorate(
    'vaultService',
    new VaultService(prisma, blobs, {
      maxVaultsPerUser: env.VAULT_MAX_VAULTS_PER_USER,
      maxDocumentsPerVault: env.VAULT_MAX_DOCUMENTS_PER_VAULT,
      maxDocumentBytes: env.VAULT_MAX_DOCUMENT_BYTES,
    }),
  );
  app.decorate('vaultKeyService', new VaultKeyService(prisma));
  app.decorate('jobService', new JobService(prisma));
  app.decorate(
    'aiRuntime',
    new AiRuntime({
      provider: env.AI_PROVIDER,
      apiKey: env.AI_API_KEY,
      model: env.AI_MODEL,
      baseUrl: env.AI_BASE_URL,
    }),
  );
  app.decorate(
    'fccService',
    new FccService({
      rpcUrl: env.FLARE_RPC_URL,
      chainId: env.FLARE_CHAIN_ID,
      instructionSenderAddress: env.FCC_INSTRUCTION_SENDER,
      extensionId: env.FCC_EXTENSION_ID,
      extProxyUrl: env.FCC_EXT_PROXY_URL,
    }),
  );
}

export const servicesPlugin: FastifyPluginAsync<{ env: ApiEnv }> = fp(registerServices);
