import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@/prisma/generated/prisma/client';

function createPrismaClient() {
  const adapter = new PrismaPg({ connectionString: `${process.env.DATABASE_URL}` });
  return new PrismaClient({ adapter });
}

// Saat development, hot reload mengevaluasi ulang modul ini. Tanpa cache di globalThis,
// setiap reload membuat connection pool baru sampai koneksi database habis.
const globalForPrisma = globalThis as unknown as { prisma?: ReturnType<typeof createPrismaClient> };

const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export { prisma };
