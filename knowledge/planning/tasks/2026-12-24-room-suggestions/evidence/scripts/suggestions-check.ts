// Checks the rules in apps/web/src/suggestions.ts (PRD R1-R8). The project has no test runner.
// Rerun from the project root: apps/api/node_modules/.bin/tsx <this file>
import assert from 'node:assert/strict';
import type { Reservation, Resource } from '../../../../../../apps/web/src/api/types';
import {
  DURATIONS,
  largestCapacity,
  parseSearch,
  roomsThatFit,
  suggestBlocks,
} from '../../../../../../apps/web/src/suggestions';
import { atBusinessTime, formatTime } from '../../../../../../apps/web/src/time';

const PEOPLE_RULE = 'O número de pessoas deve ser um número inteiro, a partir de 1.';
const DURATION_RULE = 'A duração vai de 30 minutos a 4 horas, em intervalos de 30 minutos.';
const DAY = '2027-03-10';
const BEFORE_DAY = atBusinessTime('2027-03-09', 12 * 60);

const at = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return atBusinessTime(DAY, hours * 60 + minutes);
};
const booked = (start: string, end: string) =>
  ({ start: at(start), end: at(end) }) as Reservation;
const room = (name: string, capacity: number | null) =>
  ({ id: name, type: 'ROOM', name, capacity }) as Resource;
const starts = (durationMinutes: number, reservations: Reservation[], now: Date) =>
  suggestBlocks({ people: 1, durationMinutes, date: DAY }, reservations, now).map(
    (block) => formatTime(block.start),
  );

function check(name: string, run: () => void) {
  run();
  console.log('ok', name);
}

check('R1: all fields empty give three problems', () => {
  assert.deepEqual(parseSearch({ people: '', duration: '', date: '' }), {
    problems: ['Informe o número de pessoas.', 'Escolha a duração.', 'Escolha o dia.'],
  });
});

check('R2: 0, -2 and 2.5 people are refused', () => {
  for (const people of ['0', '-2', '2.5']) {
    assert.deepEqual(parseSearch({ people, duration: '60', date: DAY }), {
      problems: [PEOPLE_RULE],
    });
  }
});

check('R1-R3: a valid input becomes a search', () => {
  assert.deepEqual(parseSearch({ people: '4', duration: '120', date: DAY }), {
    search: { people: 4, durationMinutes: 120, date: DAY },
  });
});

check('R3: durations go from 30 to 240 in steps of 30', () => {
  assert.deepEqual(DURATIONS, [30, 60, 90, 120, 150, 180, 210, 240]);
  assert.deepEqual(parseSearch({ people: '4', duration: '270', date: DAY }), {
    problems: [DURATION_RULE],
  });
});

check('R4-R6: 5 people get the 6-seat room, then the 40-seat one', () => {
  const resources = [room('a', 40), room('b', 4), room('c', null), room('d', 6)];
  assert.deepEqual(
    roomsThatFit(resources, 5).map((r) => r.capacity),
    [6, 40],
  );
});

check('R4: 41 people fit nowhere; the largest room has 40', () => {
  const resources = [room('a', 40), room('b', 4), room('c', null)];
  assert.deepEqual(roomsThatFit(resources, 41), []);
  assert.equal(largestCapacity(resources), 40);
  assert.equal(largestCapacity([room('c', null)]), null);
});

check('R7: free 08:00-12:00, 2 hours', () => {
  const reservations = [booked('12:00', '20:00')];
  assert.deepEqual(starts(120, reservations, BEFORE_DAY), [
    '08:00', '08:30', '09:00', '09:30', '10:00',
  ]);
  const [first] = suggestBlocks(
    { people: 1, durationMinutes: 120, date: DAY },
    reservations,
    BEFORE_DAY,
  );
  assert.deepEqual(first, { start: at('08:00'), end: at('10:00') });
});

check('R8: empty day, 4 hours, from 08:00 to 16:00', () => {
  const found = starts(240, [], BEFORE_DAY);
  assert.equal(found[0], '08:00');
  assert.equal(found.at(-1), '16:00');
});

check('R8: only future starts, at 15:10 and at exactly 15:30', () => {
  assert.equal(starts(120, [], at('15:10'))[0], '15:30');
  assert.equal(starts(120, [], at('15:30'))[0], '16:00');
});

check('R8: a past day has no block', () => {
  assert.deepEqual(starts(30, [], atBusinessTime('2027-03-11', 8 * 60)), []);
});

console.log('PASS suggestions-check');
