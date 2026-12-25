// Checks apps/web/src/series-review.ts (PRD R9-R13). The project has no test runner.
// Rerun from the project root: apps/api/node_modules/.bin/tsx <this file>
import assert from 'node:assert/strict';
import { reviewRows, type Choice } from '../../../../../../apps/web/src/series-review';

const saoPaulo = (date: string, time: string) => new Date(`${date}T${time}:00-03:00`);
const occurrence = (date: string, conflict: boolean) => ({
  date,
  start: saoPaulo(date, '10:00'),
  end: saoPaulo(date, '11:00'),
  conflict,
});
const block = (date: string, start: string, end: string) => ({
  start: saoPaulo(date, start),
  end: saoPaulo(date, end),
});

const FREE = '2027-03-02';
const TAKEN = '2027-03-09';
const occurrences = [occurrence(FREE, false), occurrence(TAKEN, true)];
const blocks = { [TAKEN]: [block(TAKEN, '11:00', '12:00'), block(TAKEN, '14:30', '15:30')] };

const rows = (choices: Record<string, Choice> = {}, byDate = blocks, list = occurrences) =>
  reviewRows(list, choices, byDate).map(({ date, status, time }) => ({ date, status, time }));
const move = (time: string): Choice => ({ kind: 'move', time });

const checks: [string, () => void][] = [
  ['R10: a conflict without a choice stays a conflict, with no time', () => {
    assert.deepEqual(rows(), [
      { date: FREE, status: 'free', time: '10:00' },
      { date: TAKEN, status: 'conflict', time: null },
    ]);
  }],
  ['R9: a move to a listed block is "moved" to that time', () => {
    assert.deepEqual(rows({ [TAKEN]: move('14:30') })[1], { date: TAKEN, status: 'moved', time: '14:30' });
  }],
  ['R13: a move to a block that is no longer free is a conflict again', () => {
    assert.deepEqual(rows({ [TAKEN]: move('16:00') })[1], { date: TAKEN, status: 'conflict', time: null });
  }],
  ['R11: skipping a free date adds no row', () => {
    assert.deepEqual(rows({ [FREE]: { kind: 'skip' } }), [
      { date: FREE, status: 'skipped', time: null },
      { date: TAKEN, status: 'conflict', time: null },
    ]);
  }],
  ['R13: a move stays when the conflict of its date disappeared', () => {
    const list = [occurrence(TAKEN, false)];
    assert.deepEqual(rows({ [TAKEN]: move('11:00') }, blocks, list), [
      { date: TAKEN, status: 'moved', time: '11:00' },
    ]);
  }],
  ['a move is kept while its day is still loading', () => {
    assert.equal(rows({ [TAKEN]: move('11:00') }, {})[1].status, 'moved');
  }],
];

for (const [name, check] of checks) {
  check();
  console.log('ok', name);
}
console.log('PASS series-review-check');
