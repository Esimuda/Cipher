import fp from 'fastify-plugin';
import type { FastifyPluginAsync } from 'fastify';

/** Uniform JSON errors with requestId — never attach request bodies (ADR 0014). */
const errorHandlerPlugin: FastifyPluginAsync = async (app) => {
  app.setErrorHandler((error, request, reply) => {
    const statusCode =
      typeof error === 'object' && error && 'statusCode' in error && typeof error.statusCode === 'number'
        ? error.statusCode
        : 500;
    const code =
      typeof error === 'object' && error && 'code' in error && typeof error.code === 'string'
        ? error.code
        : statusCode >= 500
          ? 'internal_error'
          : 'request_error';
    const message = error instanceof Error ? error.message : String(error);

    request.log.error(
      {
        err: error,
        requestId: request.requestId,
        route: request.routeOptions?.url,
        method: request.method,
      },
      'request_failed',
    );

    if (reply.sent) return;
    return reply.status(statusCode).send({
      error: code,
      message: statusCode >= 500 ? 'Internal server error' : message,
      requestId: request.requestId,
    });
  });

  app.setNotFoundHandler((request, reply) =>
    reply.status(404).send({
      error: 'not_found',
      message: `Route ${request.method} ${request.url} not found`,
      requestId: request.requestId,
    }),
  );
};

export const errorHandlerPluginFp = fp(errorHandlerPlugin);
