import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { createSeries } from '../api/client';
import {
  reservationsKey,
  resourceReservationsQuery,
  resourcesQuery,
  seriesPreviewQuery,
} from '../api/queries';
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
import { reviewRows, type Choice, type ReviewRow } from '../series-review';
import { DURATIONS, suggestBlocks } from '../suggestions';
import { BUSINESS_TZ, formatDate, formatDuration, formatTime } from '../time';
import { isConflict } from '../useBooking';
import { useNow } from '../useNow';
import styles from './RecurringPage.module.css';

const STATUS_LABELS: Record<ReviewRow['status'], string> = {
  free: 'Livre',
  conflict: 'Conflito',
  moved: 'Horário trocado',
  skipped: 'Pulada',
};

const TAKEN_MEANWHILE =
  'Nada foi reservado: uma das datas acabou de ser reservada por outra pessoa. Revise as datas marcadas.';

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
  const queryClient = useQueryClient();
  const preview = useQuery(seriesPreviewQuery(rule));
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [pointOut, setPointOut] = useState(false);
  const now = useNow();

  const occurrences = preview.data?.occurrences ?? [];
  const dayDates = occurrences
    .filter((o) => o.conflict || choices[o.date]?.kind === 'move')
    .map((o) => o.date);
  const days = useQueries({
    queries: dayDates.map((date) =>
      resourceReservationsQuery(rule.resourceId, date),
    ),
  });
  const blocksByDate = Object.fromEntries(
    dayDates.flatMap((date, i) => {
      const reservations = days[i].data;
      if (!reservations) return [];
      const search = { date, durationMinutes: rule.durationMinutes };
      return [[date, suggestBlocks(search, reservations, now)]];
    }),
  );
  const rows = reviewRows(occurrences, choices, blocksByDate);

  const confirm = useMutation({
    mutationFn: (bookings: { date: string; time: string }[]) =>
      createSeries(rule, bookings),
    // Returned, so "Confirmar" stays disabled until the review has reloaded.
    onError: () => queryClient.invalidateQueries({ queryKey: reservationsKey }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reservationsKey });
    },
  });

  if (confirm.data) {
    const count = confirm.data.reservations.length;
    return (
      <Message tone="success">
        {count === 1 ? '1 reserva criada' : `${count} reservas criadas`}
      </Message>
    );
  }
  if (preview.error) return <ErrorMessage error={preview.error} />;
  if (!preview.data) return <Message>Carregando…</Message>;
  if (preview.data.problem) {
    return (
      <Message tone="error">{PROBLEM_TEXTS[preview.data.problem]}</Message>
    );
  }

  const pending = rows.filter((row) => row.status === 'conflict');
  const bookings = rows.flatMap(({ date, time }) =>
    time === null ? [] : [{ date, time }],
  );
  const loading = dayDates.some((date) => !blocksByDate[date]);
  const dayError = days.find((day) => day.error)?.error;

  function choose(date: string, choice: Choice | null) {
    setChoices((current) => {
      const next = { ...current };
      if (choice) next[date] = choice;
      else delete next[date];
      return next;
    });
  }

  function submit() {
    confirm.reset();
    setPointOut(pending.length > 0);
    if (pending.length === 0 && bookings.length > 0) confirm.mutate(bookings);
  }

  return (
    <>
      <ul className={styles.rows}>
        {rows.map((row) => (
          <li
            key={row.date}
            className={
              pointOut && row.status === 'conflict'
                ? `${styles.row} ${styles.pending}`
                : styles.row
            }
          >
            <div className={styles.summary}>
              <span>
                {weekdayName.format(row.start)}, {formatDate(row.start)} ·{' '}
                {row.time ?? formatTime(row.start)}
              </span>
              <span className={styles[row.status]}>
                {STATUS_LABELS[row.status]}
              </span>
            </div>
            <div className={styles.actions}>
              {(row.status === 'conflict' || row.status === 'moved') &&
                (row.blocks.length > 0 ? (
                  row.blocks.map((block) => {
                    const time = formatTime(block.start);
                    return (
                      <button
                        key={time}
                        type="button"
                        aria-pressed={row.time === time}
                        onClick={() => choose(row.date, { kind: 'move', time })}
                      >
                        {time}–{formatTime(block.end)}
                      </button>
                    );
                  })
                ) : blocksByDate[row.date] ? (
                  <span>Nenhum horário livre neste dia.</span>
                ) : null)}
              <button
                type="button"
                className={styles.skip}
                aria-pressed={row.status === 'skipped'}
                onClick={() =>
                  choose(
                    row.date,
                    row.status === 'skipped' ? null : { kind: 'skip' },
                  )
                }
              >
                Pular
              </button>
            </div>
          </li>
        ))}
      </ul>
      {dayError && (
        <ErrorMessage error={dayError}>
          Não foi possível carregar os horários livres.
        </ErrorMessage>
      )}
      {pointOut && pending.length > 0 && (
        <Message tone="error">
          Resolva os conflitos antes de confirmar:{' '}
          {pending.map((row) => formatDate(row.start)).join(', ')}
        </Message>
      )}
      {confirm.error && (
        <ErrorMessage error={confirm.error}>
          {isConflict(confirm.error) ? TAKEN_MEANWHILE : undefined}
        </ErrorMessage>
      )}
      <div className={styles.confirm}>
        <span>{countText(bookings.length)}</span>
        <button
          type="button"
          className={styles.primary}
          disabled={loading || confirm.isPending}
          onClick={submit}
        >
          Confirmar
        </button>
      </div>
    </>
  );
}

function countText(count: number) {
  if (count === 0) return 'Nenhuma data para reservar.';
  return count === 1
    ? '1 data será reservada'
    : `${count} datas serão reservadas`;
}
