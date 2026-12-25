// Writes one series for the first user: a past date, a cancelled date and 3 future ones.
// Run: DATABASE_URL=file:<throwaway>.db pnpm --filter api exec tsx <this file>
// Replaces the series rows of that database, so each proof starts from the same series.
import { randomUUID } from 'node:crypto';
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

const DAY_MS = 86_400_000;
const day = (offset: number) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(Date.now() + offset * DAY_MS);

async function main() {
  // The API lists users by name; the app selects the first one.
  const user = await prisma.user.findFirstOrThrow({ orderBy: { name: 'asc' } });
  const room = await prisma.resource.findFirstOrThrow({ where: { name: 'Sala Cerrado' } });
  const seriesId = randomUUID();
  const dates = { past: day(-7), future: [day(7), day(21), day(28)], cancelled: day(14) };

  await prisma.reservation.deleteMany({ where: { seriesId: { not: null } } });
  await prisma.reservation.createMany({
    data: [dates.past, dates.cancelled, ...dates.future].map((date) => ({
      seriesId,
      userId: user.id,
      resourceId: room.id,
      startAt: new Date(`${date}T10:00:00-03:00`),
      endAt: new Date(`${date}T11:00:00-03:00`),
      ...(date === dates.cancelled && { status: 'CANCELLED' as const, cancelledAt: new Date() }),
    })),
  });
  console.log(JSON.stringify({ seriesId, userId: user.id, roomId: room.id, ...dates }));
}

void main().finally(() => prisma.$disconnect());
