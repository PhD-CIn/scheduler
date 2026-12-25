// Checks apps/api/src/reservations/series-rules.ts (PRD R2-R8). The project has no test runner.
// Rerun from the project root: apps/api/node_modules/.bin/tsx <this file>
import assert from 'node:assert/strict';
import {
  expandSeries,
  type SeriesRule,
} from '../../../../../../apps/api/src/reservations/series-rules';

const saoPaulo = (date: string, time: string) => new Date(`${date}T${time}:00-03:00`);
// Monday, 1 March 2027.
const NOW = saoPaulo('2027-03-01', '12:00');

const SUNDAY = 0;
const MONDAY = 1;
const TUESDAY = 2;
const FRIDAY = 5;

const weekly = (weekday: number) => ({ frequency: 'weekly' as const, weekday });
const monthly = (ordinal: 1 | 2 | 3 | 4 | -1, weekday: number) => ({
  frequency: 'monthly' as const,
  weekday,
  ordinal,
});
const rule = (over: Partial<SeriesRule>): SeriesRule => ({
  pattern: weekly(TUESDAY),
  minuteOfDay: 15 * 60,
  durationMinutes: 60,
  startDate: '2027-03-01',
  end: { count: 4 },
  ...over,
});
const dates = (over: Partial<SeriesRule>, now = NOW) => {
  const series = expandSeries(rule(over), now);
  assert.ok('dates' in series, `refused: ${JSON.stringify(series)}`);
  return series.dates.map(({ date }) => date);
};
const refusal = (over: Partial<SeriesRule>, now = NOW) => {
  const series = expandSeries(rule(over), now);
  assert.ok('violation' in series, `accepted: ${JSON.stringify(series)}`);
  return series.violation.kind;
};

const TUESDAYS = ['2027-03-02', '2027-03-09', '2027-03-16', '2027-03-23'];

const checks: [string, () => void][] = [
  ['R6: Tuesdays from a Monday start the next day', () => assert.deepEqual(dates({}), TUESDAYS)],
  ['R6: a start date that matches is the first date', () =>
    assert.deepEqual(dates({ startDate: '2027-03-02' }), TUESDAYS)],
  ['R2: 4th and last Friday differ in a 5-Friday month', () => {
    const april = { startDate: '2027-04-01', end: { count: 2 } };
    assert.deepEqual(dates({ ...april, pattern: monthly(4, FRIDAY) }), ['2027-04-23', '2027-05-28']);
    assert.deepEqual(dates({ ...april, pattern: monthly(-1, FRIDAY) }), ['2027-04-30', '2027-05-28']);
  }],
  ['R2/R6: first Monday of each month, from a start date after it', () =>
    assert.deepEqual(
      dates({ pattern: monthly(1, MONDAY), startDate: '2027-03-02', end: { count: 3 } }),
      ['2027-04-05', '2027-05-03', '2027-06-07'],
    )],
  ['R3: an end date that matches is included', () =>
    assert.deepEqual(dates({ end: { until: '2027-03-23' } }), TUESDAYS)],
  ['R4: 30 weekly times, or an end date 7 months ahead, is too long', () => {
    assert.equal(refusal({ end: { count: 30 } }), 'SERIES_TOO_LONG');
    assert.equal(refusal({ end: { until: '2027-10-01' } }), 'SERIES_TOO_LONG');
  }],
  ['R4: from 31 August the last day allowed is 28 February', () => {
    const now = saoPaulo('2026-08-01', '12:00');
    const sundays = { pattern: weekly(SUNDAY), startDate: '2026-08-31' };
    assert.equal(dates({ ...sundays, end: { until: '2027-02-28' } }, now).at(-1), '2027-02-28');
    assert.equal(refusal({ ...sundays, end: { until: '2027-03-07' } }, now), 'SERIES_TOO_LONG');
  }],
  ['R5: a single date is too short', () =>
    assert.equal(refusal({ end: { until: '2027-03-02' } }), 'SERIES_TOO_SHORT')],
  ['R7: a start date yesterday is in the past', () =>
    assert.equal(refusal({ startDate: '2027-02-28' }), 'SERIES_START_IN_PAST')],
  ['R7: today with the time gone starts next week and still has 4 dates', () => {
    const next = ['2027-03-09', '2027-03-16', '2027-03-23', '2027-03-30'];
    const today = { startDate: '2027-03-02' };
    assert.deepEqual(dates(today, saoPaulo('2027-03-02', '16:00')), next);
    assert.deepEqual(dates(today, saoPaulo('2027-03-02', '15:00')), next);
    assert.deepEqual(dates(today, saoPaulo('2027-03-02', '14:59')), TUESDAYS);
  }],
  ['R8: 15:00 in São Paulo is 18:00 UTC on every date', () => {
    const series = expandSeries(rule({ end: { count: 26 } }), NOW);
    assert.ok('dates' in series);
    assert.equal(series.dates.length, 26);
    for (const { date, start, end } of series.dates) {
      assert.equal(start.toISOString(), `${date}T18:00:00.000Z`);
      assert.equal(end.toISOString(), `${date}T19:00:00.000Z`);
    }
  }],
];

let failed = 0;
for (const [name, check] of checks) {
  try {
    check();
    console.log(`ok ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`not ok ${name}: ${(error as Error).message.split('\n')[0]}`);
  }
}
console.log(failed === 0 ? 'PASS series-rules-check' : `FAIL series-rules-check (${failed})`);
process.exitCode = failed === 0 ? 0 : 1;
