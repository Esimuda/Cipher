import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { loadDotEnvFiles } from './config/load-dotenv.js';
import { loadEnv } from './config/env.js';
import { resolveCorsOrigin } from './config/cors.js';
import { requestIdPluginFp } from './plugins/request-id.js';
import { errorHandlerPluginFp } from './plugins/error-handler.js';
import { servicesPlugin } from './plugins/services.js';
import { healthRoutes } from './routes/health.js';
import { opsRoutes } from './routes/ops.js';
import { fccRoutes } from './routes/fcc.js';
import { authRoutes } from './routes/auth.js';
import { vaultRoutes } from './routes/vault.js';
import { jobRoutes } from './routes/jobs.js';
import { metrics } from './lib/metrics.js';

async function main(): Promise<void> {
  loadDotEnvFiles();
  const env = loadEnv();
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      // Avoid accidental body dumps of sealed payloads / ciphertext.
      serializers: {
        req(request) {
          return {
            method: request.method,
            url: request.url,
            requestId: request.requestId,
          };
        },
      },
    },
    bodyLimit: env.BODY_LIMIT_BYTES,
  });

  await app.register(requestIdPluginFp);
  await app.register(errorHandlerPluginFp);

  await app.register(cors, {
    origin: resolveCorsOrigin(env),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  await app.register(rateLimit, {
    global: true,
    max: env.RATE_LIMIT_MAX,
    timeWindow: env.RATE_LIMIT_WINDOW_MS,
    addHeadersOnExceeding: {
      'x-ratelimit-limit': true,
      'x-ratelimit-remaining': true,
      'x-ratelimit-reset': true,
    },
    addHeaders: {
      'x-ratelimit-limit': true,
      'x-ratelimit-remaining': true,
      'x-ratelimit-reset': true,
    },
    errorResponseBuilder: (request, context) => {
      metrics.recordRateLimited();
      return {
        statusCode: 429,
        error: 'rate_limited',
        message: `Rate limit exceeded, retry after ${context.after}`,
        requestId: request.requestId,
      };
    },
  });

  app.addHook('onResponse', async (request, reply) => {
    metrics.recordRequest(reply.statusCode);
    request.log.info(
      {
        requestId: request.requestId,
        method: request.method,
        url: request.url,
        statusCode: reply.statusCode,
        responseTime: reply.elapsedTime,
      },
      'request_complete',
    );
  });

  await app.register(healthRoutes);
  await app.register(opsRoutes, { env });

  // FCC status/prepare/results remain available even when product routes need DB.
  await app.register(fccRoutes, { env });

  if (env.DATABASE_URL) {
    await app.register(servicesPlugin, { env });
    await app.register(authRoutes);
    await app.register(vaultRoutes);
    await app.register(jobRoutes);
  } else {
    app.log.warn('DATABASE_URL unset — auth/vault/jobs routes disabled');
  }

  await app.listen({
    port: env.CIPHER_API_PORT,
    host: '0.0.0.0',
  });
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
