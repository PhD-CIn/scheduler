import type { Prisma } from '../generated/prisma/client';

export function confirmedOverlap(
  resourceId: string,
  start: Date,
  end: Date,
): Prisma.ReservationWhereInput {
  return {
    resourceId,
    status: 'CONFIRMED',
    startAt: { lt: end },
    endAt: { gt: start },
  };
}
