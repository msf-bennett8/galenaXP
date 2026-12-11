import { PrismaClient } from '@prisma/client';
import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaPg } from '@prisma/adapter-pg';

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set. Ensure ConfigModule loads .env before accessing the database.');
  }

  // Neon-hosted URLs use the Neon serverless adapter. Everything else (local Docker,
  // self-managed Postgres, Galena main PG) uses the standard pg adapter so both
  // local dev and Neon production behave identically at the Prisma API surface.
  const isNeon = /\.neon\.tech(\/|$|:)/i.test(connectionString);

  if (isNeon) {
    const adapter = new PrismaNeon({ connectionString });
    return new PrismaClient({ adapter });
  }

  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

/**
 * Lazy Prisma client. Created on first property access so ConfigModule.forRoot()
 * has already parsed .env by the time we read process.env.DATABASE_URL.
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    if (!globalForPrisma.prisma) {
      globalForPrisma.prisma = createPrismaClient();
    }
    const value = Reflect.get(globalForPrisma.prisma, prop);
    return typeof value === 'function' ? value.bind(globalForPrisma.prisma) : value;
  },
});

export type { PrismaClient };
