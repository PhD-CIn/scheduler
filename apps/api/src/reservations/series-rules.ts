import { TZDate } from '@date-fns/tz';
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  format,
  startOfMonth,
  subDays,
} from 'date-fns';
import { BUSINESS_TZ } from './reservation-rules';

const MAX_SPAN_MONTHS = 6;
const MIN_DATES = 2;

type Ordinal = 1 | 2 | 3 | 4 | -1;

export type SeriesRule = {
  pattern:
    | { frequency: 'weekly'; weekday: number }
    | { frequency: 'monthly'; weekday: number; ordinal: Ordinal };
  minuteOfDay: number;
  durationMinutes: number;
  startDate: string;
  end: { count: number } | { until: string };
};

export type SeriesViolation = {
  kind: 'SERIES_START_IN_PAST' | 'SERIES_TOO_LONG' | 'SERIES_TOO_SHORT';
};

export type SeriesDate = { date: string; start: Date; end: Date };

const isoDate = (day: Date) => format(day, 'yyyy-MM-dd');

function parseDay(date: string): TZDate {
  const [year, month, day] = date.split('-').map(Number);
  return new TZDate(year, month - 1, day, BUSINESS_TZ);
}

function atMinute(day: TZDate, minuteOfDay: number): Date {
  const instant = new TZDate(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    0,
    minuteOfDay,
    BUSINESS_TZ,
  );
  return new Date(instant.getTime());
}

const firstOnOrAfter = (day: TZDate, weekday: number) =>
  addDays(day, (weekday - day.getDay() + 7) % 7);

function dayOfMonthPattern(
  month: TZDate,
  weekday: number,
  ordinal: Ordinal,
): TZDate {
  if (ordinal === -1) {
    const last = endOfMonth(month);
    return subDays(last, (last.getDay() - weekday + 7) % 7);
  }
  return addWeeks(firstOnOrAfter(month, weekday), ordinal - 1);
}

function* matches(
  pattern: SeriesRule['pattern'],
  from: TZDate,
): Generator<TZDate> {
  if (pattern.frequency === 'weekly') {
    for (let day = firstOnOrAfter(from, pattern.weekday); ;) {
      yield day;
      day = addWeeks(day, 1);
    }
  }
  for (let month = startOfMonth(from); ; month = addMonths(month, 1)) {
    const day = dayOfMonthPattern(month, pattern.weekday, pattern.ordinal);
    if (isoDate(day) >= isoDate(from)) yield day;
  }
}

export function expandSeries(
  rule: SeriesRule,
  now: Date,
): { dates: SeriesDate[] } | { violation: SeriesViolation } {
  const today = isoDate(new TZDate(now, BUSINESS_TZ));
  if (rule.startDate < today) {
    return { violation: { kind: 'SERIES_START_IN_PAST' } };
  }
  const from = parseDay(rule.startDate);
  // addMonths clamps to the month end: 31 August allows up to 28 February.
  const limit = isoDate(addMonths(from, MAX_SPAN_MONTHS));
  const { end } = rule;
  const dates: SeriesDate[] = [];

  for (const day of matches(rule.pattern, from)) {
    const date = isoDate(day);
    if ('count' in end ? dates.length === end.count : date > end.until) break;
    const start = atMinute(day, rule.minuteOfDay);
    if (date === today && start <= now) continue;
    if (date > limit) return { violation: { kind: 'SERIES_TOO_LONG' } };
    dates.push({
      date,
      start,
      end: atMinute(day, rule.minuteOfDay + rule.durationMinutes),
    });
  }

  return dates.length < MIN_DATES
    ? { violation: { kind: 'SERIES_TOO_SHORT' } }
    : { dates };
}
