import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  businessDayRange,
  checkCancellation,
  checkNewReservation,
} from '../src/reservations/reservation-rules';

const now = new Date('2026-12-10T12:00:00.000Z');
const date = (value: string) => new Date(value);

describe('checkNewReservation', () => {
  it('accepts a reservation at the opening and four-hour limits', () => {
    assert.equal(
      checkNewReservation(
        date('2026-12-11T11:00:00.000Z'),
        date('2026-12-11T15:00:00.000Z'),
        now,
      ),
      null,
    );
    assert.equal(
      checkNewReservation(
        date('2026-12-11T19:00:00.000Z'),
        date('2026-12-11T23:00:00.000Z'),
        now,
      ),
      null,
    );
  });

  const invalidCases = [
    {
      name: 'rejects a start outside a 30-minute slot',
      start: '2026-12-11T13:15:00.000Z',
      end: '2026-12-11T14:00:00.000Z',
      kind: 'MISALIGNED',
    },
    {
      name: 'rejects an end outside a 30-minute slot',
      start: '2026-12-11T13:00:00.000Z',
      end: '2026-12-11T14:15:00.000Z',
      kind: 'MISALIGNED',
    },
    {
      name: 'rejects an empty range',
      start: '2026-12-11T13:00:00.000Z',
      end: '2026-12-11T13:00:00.000Z',
      kind: 'INVALID_RANGE',
    },
    {
      name: 'rejects an inverted range',
      start: '2026-12-11T14:00:00.000Z',
      end: '2026-12-11T13:00:00.000Z',
      kind: 'INVALID_RANGE',
    },
    {
      name: 'rejects more than four hours',
      start: '2026-12-11T13:00:00.000Z',
      end: '2026-12-11T17:30:00.000Z',
      kind: 'TOO_LONG',
    },
    {
      name: 'rejects a start before opening time in Sao Paulo',
      start: '2026-12-11T10:30:00.000Z',
      end: '2026-12-11T11:30:00.000Z',
      kind: 'OUTSIDE_BUSINESS_HOURS',
    },
    {
      name: 'rejects an end after closing time in Sao Paulo',
      start: '2026-12-11T22:30:00.000Z',
      end: '2026-12-11T23:30:00.000Z',
      kind: 'OUTSIDE_BUSINESS_HOURS',
    },
    {
      name: 'rejects a reservation crossing local midnight',
      start: '2026-12-12T02:30:00.000Z',
      end: '2026-12-12T03:30:00.000Z',
      kind: 'OUTSIDE_BUSINESS_HOURS',
    },
    {
      name: 'rejects a start in the past',
      start: '2026-12-10T11:00:00.000Z',
      end: '2026-12-10T12:00:00.000Z',
      kind: 'IN_THE_PAST',
    },
    {
      name: 'rejects a start exactly now',
      start: '2026-12-10T12:00:00.000Z',
      end: '2026-12-10T13:00:00.000Z',
      kind: 'IN_THE_PAST',
    },
  ] as const;

  for (const { name, start, end, kind } of invalidCases) {
    it(name, () => {
      assert.deepEqual(checkNewReservation(date(start), date(end), now), {
        kind,
      });
    });
  }
});

describe('checkCancellation', () => {
  const reservation = {
    userId: 'owner',
    status: 'CONFIRMED' as const,
    startAt: date('2026-12-11T13:00:00.000Z'),
  };

  it('accepts a future confirmed reservation owned by the user', () => {
    assert.equal(checkCancellation(reservation, 'owner', now), null);
  });

  it('rejects a different user', () => {
    assert.deepEqual(checkCancellation(reservation, 'other', now), {
      kind: 'NOT_OWNER',
    });
  });

  it('rejects a cancelled reservation', () => {
    assert.deepEqual(
      checkCancellation({ ...reservation, status: 'CANCELLED' }, 'owner', now),
      { kind: 'NOT_CANCELLABLE' },
    );
  });

  it('rejects a reservation that has started', () => {
    assert.deepEqual(
      checkCancellation({ ...reservation, startAt: now }, 'owner', now),
      { kind: 'NOT_CANCELLABLE' },
    );
  });
});

describe('businessDayRange', () => {
  it('returns the Sao Paulo day boundaries as UTC instants', () => {
    const { from, to } = businessDayRange('2026-12-11');
    assert.equal(from.getTime(), date('2026-12-11T03:00:00.000Z').getTime());
    assert.equal(to.getTime(), date('2026-12-12T03:00:00.000Z').getTime());
  });
});
