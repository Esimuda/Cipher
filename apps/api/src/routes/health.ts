import type { FastifyPluginAsync } from 'fastify';

/**
 * Health endpoints.
 *
 * GET /health — liveness
 * GET /ready  — readiness (DB when configured); 503 when DB configured but down
 */
export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get('/health', async () => ({
    status: 'ok',
    service: 'cipher-api',
  }));

  app.get('/ready', async (_request, reply) => {
    if ('prisma' in app && app.prisma) {
      try {
        await app.prisma.$queryRaw`SELECT 1`;
        return { status: 'ready', service: 'cipher-api', database: 'up' };
      } catch {
        return reply.status(503).send({
          status: 'degraded',
          service: 'cipher-api',
          database: 'down',
        });
      }
    }
    return { status: 'ready', service: 'cipher-api', database: 'unconfigured' };
  });
};
