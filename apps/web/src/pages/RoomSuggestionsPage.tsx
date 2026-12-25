import { useQueries, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { resourceReservationsQuery, resourcesQuery } from '../api/queries';
import { BookingFeedback } from '../components/BookingFeedback';
import { ErrorMessage, Message } from '../components/Message';
import {
  DURATION_LIMIT,
  DURATIONS,
  largestCapacity,
  parseSearch,
  roomsThatFit,
  suggestBlocks,
  type RoomSearch,
} from '../suggestions';
import { formatDate, formatTime, todayInBusinessTz } from '../time';
import { useBooking } from '../useBooking';
import { useNow } from '../useNow';
import styles from './RoomSuggestionsPage.module.css';

type Selection = { roomId: string; start: number };

export function RoomSuggestionsPage() {
  const [submitted, setSubmitted] = useState<ReturnType<
    typeof parseSearch
  > | null>(null);
  const [selected, setSelected] = useState<Selection | null>(null);
  // Held here, not in Suggestions, so the outcome stays on screen when no block is left.
  const book = useBooking(() => setSelected(null));

  function toggle(roomId: string, start: Date) {
    book.reset();
    setSelected((current) =>
      current?.roomId === roomId && current.start === start.getTime()
        ? null
        : { roomId, start: start.getTime() },
    );
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSelected(null);
    book.reset();
    const fields = new FormData(event.currentTarget);
    setSubmitted(
      parseSearch({
        people: String(fields.get('people')),
        duration: String(fields.get('duration')),
        date: String(fields.get('date')),
      }),
    );
  }

  return (
    <>
      <h1>Sugestões</h1>
      <form className={styles.search} noValidate onSubmit={submit}>
        <label>
          Pessoas
          <input type="number" name="people" min={1} step={1} />
        </label>
        <label>
          Duração
          <select name="duration" aria-describedby="duration-limit">
            <option value="">Escolha a duração</option>
            {DURATIONS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {formatDuration(minutes)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Dia
          <input type="date" name="date" defaultValue={todayInBusinessTz()} />
        </label>
        <button type="submit" className={styles.primary}>
          Buscar
        </button>
        <p id="duration-limit" className={styles.hint}>
          {DURATION_LIMIT}
        </p>
      </form>
      <div className={styles.feedback}>
        <BookingFeedback book={book} />
      </div>
      {submitted &&
        ('problems' in submitted ? (
          submitted.problems.map((problem) => (
            <Message key={problem} tone="error">
              {problem}
            </Message>
          ))
        ) : (
          <Suggestions
            search={submitted.search}
            selected={selected}
            pending={book.isPending}
            onToggle={toggle}
            onBook={book.mutate}
          />
        ))}
    </>
  );
}

function Suggestions({
  search,
  selected,
  pending,
  onToggle,
  onBook,
}: {
  search: RoomSearch;
  selected: Selection | null;
  pending: boolean;
  onToggle: (roomId: string, start: Date) => void;
  onBook: (input: { resourceId: string; start: Date; end: Date }) => void;
}) {
  const resources = useQuery(resourcesQuery('ROOM'));
  const rooms = roomsThatFit(resources.data ?? [], search.people);
  const days = useQueries({
    queries: rooms.map((room) =>
      resourceReservationsQuery(room.id, search.date),
    ),
  });
  const now = useNow();

  if (resources.error) {
    return (
      <ErrorMessage error={resources.error}>
        Não foi possível carregar os recursos.
      </ErrorMessage>
    );
  }
  const dayError = days.find((day) => day.error)?.error;
  if (dayError) {
    return (
      <ErrorMessage error={dayError}>
        Não foi possível carregar a agenda.
      </ErrorMessage>
    );
  }
  if (!resources.data) return <Message>Carregando…</Message>;

  const largest = largestCapacity(resources.data);
  if (largest === null) {
    return <Message>Nenhuma sala tem capacidade cadastrada.</Message>;
  }
  if (rooms.length === 0) {
    return (
      <Message>
        {`Nenhuma sala comporta ${search.people} pessoas. A maior tem capacidade para ${largest}.`}
      </Message>
    );
  }
  if (days.some((day) => !day.data)) return <Message>Carregando…</Message>;

  const suggestions = rooms
    .map((room, i) => ({
      room,
      blocks: suggestBlocks(search, days[i].data!, now),
    }))
    .filter(({ blocks }) => blocks.length > 0);

  if (suggestions.length === 0) {
    return (
      <Message>
        Nenhum horário livre para esta busca. Tente outro dia ou uma duração
        menor.
      </Message>
    );
  }

  return (
    <ul className={styles.rooms}>
      {suggestions.map(({ room, blocks }) => {
        // Looked up in the derived list: a block that is gone cannot be confirmed.
        const chosen =
          selected?.roomId === room.id
            ? blocks.find((block) => block.start.getTime() === selected.start)
            : undefined;
        return (
          <li key={room.id} className={styles.room}>
            <h2>{room.name}</h2>
            <p className={styles.meta}>
              {[`${room.capacity} pessoas`, room.location]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <ul className={styles.blocks}>
              {blocks.map((block) => (
                <li key={block.start.getTime()}>
                  <button
                    type="button"
                    aria-pressed={block === chosen}
                    onClick={() => onToggle(room.id, block.start)}
                  >
                    {formatTime(block.start)}–{formatTime(block.end)}
                  </button>
                </li>
              ))}
            </ul>
            {chosen && (
              <div className={styles.confirm}>
                <span>
                  <strong>{room.name}</strong> · {formatDate(chosen.start)} ·{' '}
                  {formatTime(chosen.start)}–{formatTime(chosen.end)}
                </span>
                <button
                  type="button"
                  className={styles.primary}
                  disabled={pending}
                  onClick={() =>
                    onBook({
                      resourceId: room.id,
                      start: chosen.start,
                      end: chosen.end,
                    })
                  }
                >
                  Reservar
                </button>
              </div>
            )}
          </li>
        );
      })}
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
