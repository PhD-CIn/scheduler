// Adds the room with no registered capacity that the seed lacks (R5, AC-05).
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { PrismaClient } from '../../../../../../apps/api/src/generated/prisma/client';

const url = process.env.DATABASE_URL;
if (!url || url.endsWith('dev.db')) {
  console.error('Set DATABASE_URL to a throwaway database, never dev.db.');
  process.exit(1);
}

const apiRequire = createRequire(resolve(__dirname, '../../../../../../apps/api/package.json'));
const { PrismaBetterSqlite3 } = apiRequire('@prisma/adapter-better-sqlite3');
const prisma = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });

async function main() {
  await prisma.resource.create({
    data: { type: 'ROOM', name: 'Sala Sem Capacidade', capacity: null, location: 'Térreo' },
  });
  console.log('Added "Sala Sem Capacidade"');
}

void main().finally(() => prisma.$disconnect());
