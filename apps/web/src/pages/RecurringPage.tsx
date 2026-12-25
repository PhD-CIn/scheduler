import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { resourcesQuery, seriesPreviewQuery } from '../api/queries';
import type { SeriesRuleInput } from '../api/types';
import { ErrorMessage, Message } from '../components/Message';
import {
  ORDINALS,
  parseSeriesForm,
  PROBLEM_TEXTS,
  START_TIMES,
  WEEKDAYS,
  type SeriesFields,
} from '../series';
import { reviewRows, type ReviewRow } from '../series-review';
import { DURATIONS } from '../suggestions';
import { BUSINESS_TZ, formatDate } from '../time';
import styles from './RecurringPage.module.css';

const STATUS_LABELS: Record<ReviewRow['status'], string> = {
  free: 'Livre',
  conflict: 'Conflito',
};

const weekdayName = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  timeZone: BUSINESS_TZ,
});

export function RecurringPage() {
  const rooms = useQuery(resourcesQuery('ROOM'));
  const [frequency, setFrequency] =
    useState<SeriesFields['frequency']>('weekly');
  const [endKind, setEndKind] = useState<SeriesFields['endKind']>('count');
  // The id remounts the review, so sending the same rule again asks the API again.
  const [submitted, setSubmitted] = useState<{
    id: number;
    form: ReturnType<typeof parseSeriesForm>;
  } | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? '');
    const form = parseSeriesForm({
      room: field('room'),
      time: field('time'),
      duration: field('duration'),
      frequency,
      weekday: field('weekday'),
      ordinal: field('ordinal'),
      startDate: field('startDate'),
      endKind,
      count: field('count'),
      until: field('until'),
    });
    setSubmitted((current) => ({ id: (current?.id ?? 0) + 1, form }));
  }

  return (
    <>
      <h1>Reserva recorrente</h1>
      {rooms.error && (
        <ErrorMessage error={rooms.error}>
          Não foi possível carregar os recursos.
        </ErrorMessage>
      )}
      <form className={styles.form} noValidate onSubmit={submit}>
        <label>
          Sala
          <select name="room">
            <option value="">Escolha a sala</option>
            {rooms.data?.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Horário
          <select name="time">
            <option value="">Escolha o horário</option>
            {START_TIMES.map((time) => (
              <option key={time}>{time}</option>
            ))}
          </select>
        </label>
        <label>
          Duração
          <select name="duration">
            <option value="">Escolha a duração</option>
            {DURATIONS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {formatDuration(minutes)}
              </option>
            ))}
          </select>
        </label>
        <fieldset>
          <legend>Repetição</legend>
          {(['weekly', 'monthly'] as const).map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="frequency"
                checked={frequency === value}
                onChange={() => setFrequency(value)}
              />
              {value === 'weekly' ? 'Semanal' : 'Mensal'}
            </label>
          ))}
        </fieldset>
        {frequency === 'monthly' && (
          <label>
            Posição no mês
            <select name="ordinal">
              <option value="">Escolha a posição</option>
              {ORDINALS.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Dia da semana
          <select name="weekday">
            <option value="">Escolha o dia</option>
            {WEEKDAYS.map((name, weekday) => (
              <option key={name} value={weekday}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Início
          <input type="date" name="startDate" />
        </label>
        <fieldset>
          <legend>Fim</legend>
          <label>
            <input
              type="radio"
              name="endKind"
              checked={endKind === 'count'}
              onChange={() => setEndKind('count')}
            />
            Vezes
          </label>
          <input
            type="number"
            name="count"
            min={2}
            step={1}
            aria-label="Número de vezes"
            disabled={endKind !== 'count'}
          />
          <label>
            <input
              type="radio"
              name="endKind"
              checked={endKind === 'until'}
              onChange={() => setEndKind('until')}
            />
            Até
          </label>
          <input
            type="date"
            name="until"
            aria-label="Data final"
            disabled={endKind !== 'until'}
          />
        </fieldset>
        <button type="submit" className={styles.primary}>
          Revisar datas
        </button>
      </form>
      {submitted &&
        ('problems' in submitted.form ? (
          submitted.form.problems.map((problem) => (
            <Message key={problem} tone="error">
              {problem}
            </Message>
          ))
        ) : (
          <Review key={submitted.id} rule={submitted.form.rule} />
        ))}
    </>
  );
}

function Review({ rule }: { rule: SeriesRuleInput }) {
  const preview = useQuery(seriesPreviewQuery(rule));

  if (preview.error) return <ErrorMessage error={preview.error} />;
  if (!preview.data) return <Message>Carregando…</Message>;
  if (preview.data.problem) {
    return (
      <Message tone="error">{PROBLEM_TEXTS[preview.data.problem]}</Message>
    );
  }

  return (
    <ul className={styles.rows}>
      {reviewRows(preview.data.occurrences).map((row) => (
        <li key={row.date} className={styles.row}>
          <span>
            {weekdayName.format(row.start)}, {formatDate(row.start)} ·{' '}
            {row.time}
          </span>
          <span className={styles[row.status]}>
            {STATUS_LABELS[row.status]}
          </span>
        </li>
      ))}
    </ul>
  );
}

function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} minutos`;
  const whole = hours === 1 ? '1 hora' : `${hours} horas`;
  return rest === 0 ? whole : `${whole} e ${rest} minutos`;
}
