import { PrismaClient } from '@prisma/client';

export { PrismaClient };
export type * from '@prisma/client';

let prisma: PrismaClient | undefined;

/** Shared Prisma client factory for apps. */
export function createPrismaClient(datasourceUrl?: string): PrismaClient {
  return new PrismaClient({
    datasources: datasourceUrl
      ? {
          db: { url: datasourceUrl },
        }
      : undefined,
  });
}

/** Lazily constructed client for local tooling. Prefer createPrismaClient in apps. */
export function getPrismaClient(): PrismaClient {
  prisma ??= createPrismaClient();
  return prisma;
}
