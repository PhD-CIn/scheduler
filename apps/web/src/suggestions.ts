import { buildSlots, MAX_DURATION_MINUTES, SLOT_MINUTES } from './agenda';
import type { Reservation, Resource } from './api/types';

export type RoomSearch = {
  people: number;
  durationMinutes: number;
  date: string;
};
export type Room = Resource & { capacity: number };
export type Block = { start: Date; end: Date };

export const DURATIONS = Array.from(
  { length: MAX_DURATION_MINUTES / SLOT_MINUTES },
  (_, i) => (i + 1) * SLOT_MINUTES,
);
export const DURATION_LIMIT =
  'A duração vai de 30 minutos a 4 horas, em intervalos de 30 minutos.';

export function parseSearch(input: {
  people: string;
  duration: string;
  date: string;
}): { search: RoomSearch } | { problems: string[] } {
  const people = Number(input.people);
  const durationMinutes = Number(input.duration);
  const problems: string[] = [];

  if (input.people === '') {
    problems.push('Informe o número de pessoas.');
  } else if (!Number.isInteger(people) || people < 1) {
    problems.push(
      'O número de pessoas deve ser um número inteiro, a partir de 1.',
    );
  }
  if (input.duration === '') {
    problems.push('Escolha a duração.');
  } else if (!DURATIONS.includes(durationMinutes)) {
    problems.push(DURATION_LIMIT);
  }
  if (input.date === '') problems.push('Escolha o dia.');

  return problems.length > 0
    ? { problems }
    : { search: { people, durationMinutes, date: input.date } };
}

function hasCapacity(resource: Resource): resource is Room {
  return resource.capacity !== null;
}

export function roomsThatFit(resources: Resource[], people: number): Room[] {
  return resources
    .filter(hasCapacity)
    .filter((room) => room.capacity >= people)
    .sort((a, b) => a.capacity - b.capacity);
}

export function largestCapacity(resources: Resource[]): number | null {
  const capacities = resources.filter(hasCapacity).map((room) => room.capacity);
  return capacities.length > 0 ? Math.max(...capacities) : null;
}

export function suggestBlocks(
  search: Pick<RoomSearch, 'date' | 'durationMinutes'>,
  reservations: Reservation[],
  now: Date,
): Block[] {
  const slots = buildSlots(search.date, reservations, now);
  const needed = search.durationMinutes / SLOT_MINUTES;

  return slots.flatMap(({ start }, i) => {
    const run = slots.slice(i, i + needed);
    if (run.length < needed || run.some((slot) => slot.kind !== 'free')) {
      return [];
    }
    const end = new Date(start.getTime() + search.durationMinutes * 60_000);
    return [{ start, end }];
  });
}
