import type { SeriesOccurrence } from './api/types';
import { formatTime } from './time';

export type ReviewRow = {
  date: string;
  start: Date;
  time: string;
  status: 'free' | 'conflict';
};

export function reviewRows(occurrences: SeriesOccurrence[]): ReviewRow[] {
  return occurrences.map(({ date, start, conflict }) => ({
    date,
    start,
    time: formatTime(start),
    status: conflict ? 'conflict' : 'free',
  }));
}
