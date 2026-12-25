import { SLOT_MINUTES } from './agenda';
import type { SeriesPreview, SeriesRuleInput } from './api/types';

// 08:00 to 19:30: the starts that leave at least one slot before closing.
export const START_TIMES = Array.from({ length: 24 }, (_, i) => {
  const minutes = 8 * 60 + i * SLOT_MINUTES;
  return [Math.floor(minutes / 60), minutes % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
});

export const WEEKDAYS = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

export const ORDINALS = [
  { value: 1, label: 'Primeira' },
  { value: 2, label: 'Segunda' },
  { value: 3, label: 'Terceira' },
  { value: 4, label: 'Quarta' },
  { value: -1, label: 'Última' },
] as const;

export const PROBLEM_TEXTS: Record<
  NonNullable<SeriesPreview['problem']>,
  string
> = {
  PAST_START: 'A data de início não pode estar no passado.',
  TOO_LONG: 'A última data deve ser no máximo 6 meses depois do início.',
  TOO_SHORT: 'A série precisa ter pelo menos 2 datas.',
};

export type SeriesFields = {
  room: string;
  time: string;
  duration: string;
  frequency: 'weekly' | 'monthly';
  weekday: string;
  ordinal: string;
  startDate: string;
  endKind: 'count' | 'until';
  count: string;
  until: string;
};

export function parseSeriesForm(
  fields: SeriesFields,
): { rule: SeriesRuleInput } | { problems: string[] } {
  const ordinal = ORDINALS.find(
    (option) => String(option.value) === fields.ordinal,
  );
  const count = Number(fields.count);
  const end =
    fields.endKind === 'until'
      ? fields.until === ''
        ? null
        : { until: fields.until }
      : Number.isInteger(count) && count > 0
        ? { count }
        : null;
  const problems: string[] = [];

  if (fields.room === '') problems.push('Escolha a sala.');
  if (fields.time === '') problems.push('Escolha o horário.');
  if (fields.duration === '') problems.push('Escolha a duração.');
  if (fields.weekday === '') problems.push('Escolha o dia da semana.');
  if (fields.frequency === 'monthly' && !ordinal) {
    problems.push('Escolha a posição no mês.');
  }
  if (fields.startDate === '') problems.push('Escolha o dia de início.');
  if (!end) problems.push('Informe quantas vezes ou até quando a série vai.');
  if (problems.length > 0 || !end) return { problems };

  const base = {
    resourceId: fields.room,
    time: fields.time,
    durationMinutes: Number(fields.duration),
    weekday: Number(fields.weekday),
    startDate: fields.startDate,
    ...end,
  };
  return {
    rule:
      fields.frequency === 'weekly'
        ? { ...base, frequency: 'weekly' }
        : { ...base, frequency: 'monthly', ordinal: ordinal!.value },
  };
}
