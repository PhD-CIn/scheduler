import assert from 'node:assert/strict';
import { HttpException, Logger } from '@nestjs/common';
import { describe, it, mock, type TestContext } from 'node:test';
import type { User } from '../src/generated/prisma/client';
import type { PrismaService } from '../src/prisma.service';
import {
  VIOLATIONS,
  type RuleViolation,
} from '../src/reservations/reservation-rules';
import {
  reservationInclude,
  toReservationResponse,
} from '../src/reservations/reservation.mapper';
import { ReservationScope } from '../src/reservations/reservation.dto';
import { ReservationsService } from '../src/reservations/reservations.service';
import { reservationMetrics } from '../src/telemetry/reservation-metrics';

const now = new Date('2026-12-10T12:00:00.000Z');
const start = new Date('2026-12-11T13:00:00.000Z');
const end = new Date('2026-12-11T14:00:00.000Z');
const user: User = {
  id: 'user-1',
  name: 'User One',
  email: 'one@example.com',
  createdAt: now,
};
const resource = {
  id: 'resource-1',
  name: 'Room One',
  type: 'ROOM' as const,
  description: null,
  capacity: 4,
  location: null,
  createdAt: now,
};
const row: Parameters<typeof toReservationResponse>[0] = {
  id: 'reservation-1',
  resourceId: resource.id,
  userId: user.id,
  startAt: start,
  endAt: end,
  status: 'CONFIRMED',
  createdAt: now,
  cancelledAt: null,
  resource: { id: resource.id, name: resource.name, type: resource.type },
  user: { id: user.id, name: user.name },
};
const cancelledRow = {
  ...row,
  status: 'CANCELLED' as const,
  cancelledAt: now,
};
const dto = {
  resourceId: resource.id,
  start: start.toISOString(),
  end: end.toISOString(),
};

type Row = typeof row;

function setup(t: TestContext) {
  t.mock.timers.enable({ apis: ['Date'], now });
  t.after(() => t.mock.timers.reset());
  t.mock.method(Logger.prototype, 'log', () => undefined);
  t.mock.method(Logger.prototype, 'warn', () => undefined);
}

function makeHarness({
  foundResource = resource as typeof resource | null,
  overlap = null as { id: string } | null,
  foundReservation = row as Row | null,
  rows = [row] as Row[],
} = {}) {
  const findResource = mock.fn(async (_query: unknown) => foundResource);
  const findFirst = mock.fn(async (_query: unknown) => overlap);
  const create = mock.fn(async (_query: unknown) => row);
  const findReservation = mock.fn(async (_query: unknown) => foundReservation);
  const update = mock.fn(async (_query: unknown) => cancelledRow);
  const findMany = mock.fn(async (_query: unknown) => rows);
  const tx = {
    reservation: { findFirst, create, findUnique: findReservation, update },
  };
  const transaction = mock.fn(
    async (operation: (client: typeof tx) => Promise<unknown>) => operation(tx),
  );
  const prisma = {
    resource: { findUnique: findResource },
    reservation: { findMany },
    $transaction: transaction,
  } as unknown as PrismaService;
  return {
    service: new ReservationsService(prisma),
    findResource,
    findFirst,
    create,
    findReservation,
    update,
    findMany,
    transaction,
  };
}

async function rejectsWith(
  operation: Promise<unknown>,
  kind: RuleViolation['kind'],
) {
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof HttpException);
    assert.equal(error.getStatus(), VIOLATIONS[kind].status);
    assert.equal(error.message, VIOLATIONS[kind].message);
    return true;
  });
}

describe('ReservationsService.create', () => {
  it('rejects an invalid range before reading the database', async (t) => {
    setup(t);
    const harness = makeHarness();

    await rejectsWith(
      harness.service.create(user, { ...dto, end: dto.start }),
      'INVALID_RANGE',
    );
    assert.equal(harness.findResource.mock.callCount(), 0);
    assert.equal(harness.transaction.mock.callCount(), 0);
  });

  it('rejects an unknown resource before starting a transaction', async (t) => {
    setup(t);
    const harness = makeHarness({ foundResource: null });

    await rejectsWith(harness.service.create(user, dto), 'RESOURCE_NOT_FOUND');
    assert.deepEqual(harness.findResource.mock.calls[0]?.arguments[0], {
      where: { id: resource.id },
    });
    assert.equal(harness.transaction.mock.callCount(), 0);
  });

  it('checks confirmed overlapping reservations and rejects a conflict', async (t) => {
    setup(t);
    const conflictMetric = t.mock.method(reservationMetrics.conflicts, 'add');
    const harness = makeHarness({ overlap: { id: 'existing' } });

    await rejectsWith(harness.service.create(user, dto), 'CONFLICT');
    assert.equal(harness.transaction.mock.callCount(), 1);
    assert.deepEqual(harness.findFirst.mock.calls[0]?.arguments[0], {
      where: {
        resourceId: resource.id,
        status: 'CONFIRMED',
        startAt: { lt: end },
        endAt: { gt: start },
      },
      select: { id: true },
    });
    assert.equal(harness.create.mock.callCount(), 0);
    assert.deepEqual(conflictMetric.mock.calls[0]?.arguments, [
      1,
      { 'resource.type': 'ROOM' },
    ]);
  });

  it('creates and maps a reservation inside the transaction', async (t) => {
    setup(t);
    const createdMetric = t.mock.method(reservationMetrics.created, 'add');
    const harness = makeHarness();

    const result = await harness.service.create(user, dto);

    assert.equal(harness.transaction.mock.callCount(), 1);
    assert.deepEqual(harness.create.mock.calls[0]?.arguments[0], {
      data: {
        resourceId: resource.id,
        userId: user.id,
        startAt: start,
        endAt: end,
      },
      include: reservationInclude,
    });
    assert.deepEqual(result, toReservationResponse(row));
    assert.deepEqual(createdMetric.mock.calls[0]?.arguments, [
      1,
      { 'resource.type': 'ROOM' },
    ]);
  });
});

describe('ReservationsService.listMine', () => {
  for (const { scope, comparison, direction } of [
    { scope: ReservationScope.Upcoming, comparison: 'gt', direction: 'asc' },
    { scope: ReservationScope.Past, comparison: 'lte', direction: 'desc' },
  ] as const) {
    it(`filters and orders ${scope} reservations`, async (t) => {
      setup(t);
      const harness = makeHarness();

      const result = await harness.service.listMine(user, scope);

      assert.deepEqual(harness.findMany.mock.calls[0]?.arguments[0], {
        where: { userId: user.id, endAt: { [comparison]: now } },
        include: reservationInclude,
        orderBy: { startAt: direction },
      });
      assert.deepEqual(result, [toReservationResponse(row)]);
    });
  }
});

describe('ReservationsService.cancel', () => {
  it('rejects an unknown reservation without updating it', async (t) => {
    setup(t);
    const harness = makeHarness({ foundReservation: null });

    await rejectsWith(
      harness.service.cancel(user, row.id),
      'RESERVATION_NOT_FOUND',
    );
    assert.deepEqual(harness.findReservation.mock.calls[0]?.arguments[0], {
      where: { id: row.id },
    });
    assert.equal(harness.update.mock.callCount(), 0);
  });

  for (const { name, reservation, kind } of [
    {
      name: 'another user',
      reservation: { ...row, userId: 'someone-else' },
      kind: 'NOT_OWNER',
    },
    {
      name: 'a cancelled reservation',
      reservation: { ...row, status: 'CANCELLED' as const },
      kind: 'NOT_CANCELLABLE',
    },
    {
      name: 'a reservation that has started',
      reservation: { ...row, startAt: now },
      kind: 'NOT_CANCELLABLE',
    },
  ] as const) {
    it(`rejects ${name} without updating it`, async (t) => {
      setup(t);
      const harness = makeHarness({ foundReservation: reservation });

      await rejectsWith(harness.service.cancel(user, row.id), kind);
      assert.equal(harness.update.mock.callCount(), 0);
    });
  }

  it('updates a valid reservation and maps the result', async (t) => {
    setup(t);
    const cancelledMetric = t.mock.method(reservationMetrics.cancelled, 'add');
    const harness = makeHarness();

    const result = await harness.service.cancel(user, row.id);

    assert.equal(harness.transaction.mock.callCount(), 1);
    assert.deepEqual(harness.update.mock.calls[0]?.arguments[0], {
      where: { id: row.id },
      data: { status: 'CANCELLED', cancelledAt: now },
      include: reservationInclude,
    });
    assert.deepEqual(result, toReservationResponse(cancelledRow));
    assert.deepEqual(cancelledMetric.mock.calls[0]?.arguments, [
      1,
      { 'resource.type': 'ROOM' },
    ]);
  });
});
