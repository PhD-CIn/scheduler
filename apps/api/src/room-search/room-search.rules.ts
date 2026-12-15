import {
  businessDayRange,
  checkNewReservation,
  type RuleViolation,
} from '../reservations/reservation-rules';

const STEP_MINUTES = 30;
const MAX_MINUTES = 4 * 60;
const MINUTE_MS = 60 * 1000;

export interface SearchableResource {
  id: string;
  type: 'ROOM' | 'EQUIPMENT';
  name: string;
  capacity: number | null;
  location: string | null;
}

export interface BusyRange {
  resourceId: string;
  startAt: Date;
  endAt: Date;
}

export interface Block {
  start: Date;
  end: Date;
}

export interface RoomOption {
  id: string;
  name: string;
  capacity: number;
  location: string | null;
  blocks: Block[];
}

export interface RoomSearchResult {
  outcome: 'FOUND' | 'NO_ROOM_FITS' | 'NO_FREE_BLOCK';
  largestCapacity: number | null;
  rooms: RoomOption[];
}

export function checkRoomSearch(
  { duration, date }: { duration: number; date: string },
  now: Date,
): RuleViolation | null {
  if (
    duration < STEP_MINUTES ||
    duration > MAX_MINUTES ||
    duration % STEP_MINUTES !== 0
  )
    return { kind: 'INVALID_DURATION' };
  if (businessDayRange(date).to <= now) return { kind: 'DATE_IN_THE_PAST' };
  return null;
}

function bookableBlocks(date: string, duration: number, now: Date): Block[] {
  const { from, to } = businessDayRange(date);
  const blocks: Block[] = [];
  for (
    let t = from.getTime();
    t < to.getTime();
    t += STEP_MINUTES * MINUTE_MS
  ) {
    const start = new Date(t);
    const end = new Date(t + duration * MINUTE_MS);
    if (checkNewReservation(start, end, now) === null)
      blocks.push({ start, end });
  }
  return blocks;
}

export function findRoomOptions(
  resources: SearchableResource[],
  busy: BusyRange[],
  {
    people,
    duration,
    date,
  }: { people: number; duration: number; date: string },
  now: Date,
): RoomSearchResult {
  const rooms = resources.flatMap(({ type, capacity, ...room }) =>
    type === 'ROOM' && capacity !== null ? [{ ...room, capacity }] : [],
  );
  const largestCapacity = rooms.length
    ? Math.max(...rooms.map((room) => room.capacity))
    : null;
  const fitting = rooms
    .filter((room) => room.capacity >= people)
    .sort((a, b) => a.capacity - b.capacity || a.name.localeCompare(b.name));
  if (fitting.length === 0)
    return { outcome: 'NO_ROOM_FITS', largestCapacity, rooms: [] };

  const bookable = bookableBlocks(date, duration, now);
  const options = fitting
    .map((room) => {
      const roomBusy = busy.filter((row) => row.resourceId === room.id);
      const blocks = bookable.filter(
        ({ start, end }) =>
          !roomBusy.some((row) => row.startAt < end && row.endAt > start),
      );
      return { ...room, blocks };
    })
    .filter((option) => option.blocks.length > 0);

  return options.length
    ? { outcome: 'FOUND', largestCapacity, rooms: options }
    : { outcome: 'NO_FREE_BLOCK', largestCapacity, rooms: [] };
}
