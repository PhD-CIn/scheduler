import type { SeriesOccurrence } from './api/types';
import type { Block } from './suggestions';
import { formatTime } from './time';

export type Choice = { kind: 'skip' } | { kind: 'move'; time: string };

export type ReviewRow = {
  date: string;
  start: Date;
  time: string | null;
  status: 'free' | 'conflict' | 'moved' | 'skipped';
  blocks: Block[];
};

export function reviewRows(
  occurrences: SeriesOccurrence[],
  choices: Record<string, Choice>,
  blocksByDate: Record<string, Block[]>,
): ReviewRow[] {
  return occurrences.map(({ date, start, conflict }) => {
    const choice = choices[date];
    const blocks = blocksByDate[date];
    const row = { date, start, blocks: blocks ?? [] };

    if (choice?.kind === 'skip') {
      return { ...row, status: 'skipped', time: null };
    }
    if (choice?.kind === 'move') {
      // Without the day's blocks yet, the choice cannot be judged.
      const gone =
        blocks && !blocks.some((b) => formatTime(b.start) === choice.time);
      return gone
        ? { ...row, status: 'conflict', time: null }
        : { ...row, status: 'moved', time: choice.time };
    }
    return conflict
      ? { ...row, status: 'conflict', time: null }
      : { ...row, status: 'free', time: formatTime(start) };
  });
}
