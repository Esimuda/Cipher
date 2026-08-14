import type { FastifyReply, FastifyRequest } from 'fastify';
import type { AuthContext } from '@cipher/auth';

declare module 'fastify' {
  interface FastifyRequest {
    auth?: AuthContext;
  }
}

class AuthError extends Error {
  statusCode = 401;
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

export async function requireAuth(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  const header = request.headers.authorization;
  if (!header) {
    throw new AuthError('Missing Authorization header');
  }
  try {
    request.auth = await request.server.authService.authenticateBearer(header);
  } catch (error) {
    throw new AuthError(error instanceof Error ? error.message : 'invalid session');
  }
}
