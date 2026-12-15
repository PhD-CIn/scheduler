import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  checkRoomSearch,
  findRoomOptions,
} from '../src/room-search/room-search.rules';

const now = new Date('2026-12-10T12:00:00.000Z');
const date = '2026-12-11';

type Resource = Parameters<typeof findRoomOptions>[0][number];

const room = (id: string, name: string, capacity: number | null): Resource => ({
  id,
  type: 'ROOM',
  name,
  capacity,
  location: `Floor ${id}`,
});

const rooms: Resource[] = [
  room('p', 'P', 4),
  room('b', 'B', 6),
  room('a', 'A', 6),
  room('n', 'N', null),
  room('z', 'Z', 40),
  { id: 'e', type: 'EQUIPMENT', name: 'E', capacity: null, location: null },
];

const busy = (resourceId: string, start: string, end: string) => ({
  resourceId,
  startAt: new Date(start),
  endAt: new Date(end),
});

const starts = (blocks: { start: Date }[]) =>
  blocks.map((block) => block.start.toISOString());

describe('checkRoomSearch', () => {
  it('accepts 30 and 240 minutes', () => {
    assert.equal(checkRoomSearch({ duration: 30, date }, now), null);
    assert.equal(checkRoomSearch({ duration: 240, date }, now), null);
  });

  it('rejects 0, 45 and 270 minutes', () => {
    for (const duration of [0, 45, 270])
      assert.deepEqual(checkRoomSearch({ duration, date }, now), {
        kind: 'INVALID_DURATION',
      });
  });

  it('rejects yesterday in São Paulo', () => {
    assert.deepEqual(
      checkRoomSearch({ duration: 60, date: '2026-12-09' }, now),
      { kind: 'DATE_IN_THE_PAST' },
    );
  });

  it('accepts today', () => {
    assert.equal(
      checkRoomSearch({ duration: 60, date: '2026-12-10' }, now),
      null,
    );
  });
});

describe('findRoomOptions', () => {
  it('keeps rooms with capacity >= people, smallest first, ties by name', () => {
    const result = findRoomOptions(
      rooms,
      [],
      { people: 5, duration: 60, date },
      now,
    );
    assert.equal(result.outcome, 'FOUND');
    assert.deepEqual(
      result.rooms.map((option) => option.name),
      ['A', 'B', 'Z'],
    );
    assert.deepEqual(
      { ...result.rooms[0], blocks: undefined },
      {
        id: 'a',
        name: 'A',
        capacity: 6,
        location: 'Floor a',
        blocks: undefined,
      },
    );
  });

  it('an empty day yields 60-minute blocks from 08:00 to 20:00 in 30-minute steps', () => {
    const [option] = findRoomOptions(
      [room('a', 'A', 6)],
      [],
      { people: 5, duration: 60, date },
      now,
    ).rooms;
    assert.equal(option.blocks.length, 23);
    assert.deepEqual(option.blocks[0], {
      start: new Date('2026-12-11T11:00:00.000Z'),
      end: new Date('2026-12-11T12:00:00.000Z'),
    });
    assert.deepEqual(option.blocks.at(-1), {
      start: new Date('2026-12-11T22:00:00.000Z'),
      end: new Date('2026-12-11T23:00:00.000Z'),
    });
  });

  it('a reservation 10:00-11:00 local hides only overlapping starts', () => {
    const [option] = findRoomOptions(
      [room('a', 'A', 6)],
      [busy('a', '2026-12-11T13:00:00.000Z', '2026-12-11T14:00:00.000Z')],
      { people: 5, duration: 60, date },
      now,
    ).rooms;
    const found = starts(option.blocks);
    for (const hidden of ['12:30', '13:00', '13:30'])
      assert.ok(!found.includes(`2026-12-11T${hidden}:00.000Z`), hidden);
    for (const kept of ['12:00', '14:00'])
      assert.ok(found.includes(`2026-12-11T${kept}:00.000Z`), kept);
  });

  it('ignores busy rows of other rooms', () => {
    const [option] = findRoomOptions(
      [room('a', 'A', 6)],
      [busy('b', '2026-12-11T11:00:00.000Z', '2026-12-11T23:00:00.000Z')],
      { people: 5, duration: 60, date },
      now,
    ).rooms;
    assert.equal(option.blocks.length, 23);
  });

  it('today hides starts at or before now', () => {
    const [option] = findRoomOptions(
      [room('a', 'A', 6)],
      [],
      { people: 5, duration: 30, date: '2026-12-10' },
      now,
    ).rooms;
    assert.equal(
      option.blocks[0].start.toISOString(),
      '2026-12-10T12:30:00.000Z',
    );
  });

  it('a fully booked room is dropped', () => {
    const result = findRoomOptions(
      [room('a', 'A', 6), room('b', 'B', 8)],
      [busy('a', '2026-12-11T11:00:00.000Z', '2026-12-11T23:00:00.000Z')],
      { people: 5, duration: 60, date },
      now,
    );
    assert.equal(result.outcome, 'FOUND');
    assert.deepEqual(
      result.rooms.map((option) => option.id),
      ['b'],
    );
  });

  it('fitting rooms but no block gives NO_FREE_BLOCK', () => {
    const result = findRoomOptions(
      rooms,
      ['a', 'b', 'z'].map((id) =>
        busy(id, '2026-12-11T11:00:00.000Z', '2026-12-11T23:00:00.000Z'),
      ),
      { people: 5, duration: 60, date },
      now,
    );
    assert.deepEqual(result, {
      outcome: 'NO_FREE_BLOCK',
      rooms: [],
      largestCapacity: 40,
    });
  });

  it('more people than the largest room gives NO_ROOM_FITS', () => {
    assert.deepEqual(
      findRoomOptions(rooms, [], { people: 41, duration: 60, date }, now),
      { outcome: 'NO_ROOM_FITS', rooms: [], largestCapacity: 40 },
    );
  });

  it('no room with a capacity gives NO_ROOM_FITS with null', () => {
    assert.deepEqual(
      findRoomOptions(
        [room('n', 'N', null), rooms[5]],
        [],
        { people: 1, duration: 60, date },
        now,
      ),
      { outcome: 'NO_ROOM_FITS', rooms: [], largestCapacity: null },
    );
  });

  it('4-hour blocks never cross 20:00', () => {
    const [option] = findRoomOptions(
      [room('a', 'A', 6)],
      [],
      { people: 5, duration: 240, date },
      now,
    ).rooms;
    assert.equal(option.blocks.length, 17);
    assert.deepEqual(option.blocks.at(-1), {
      start: new Date('2026-12-11T19:00:00.000Z'),
      end: new Date('2026-12-11T23:00:00.000Z'),
    });
  });
});
