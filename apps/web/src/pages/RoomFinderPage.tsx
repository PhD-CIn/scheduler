import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { createReservation } from '../api/client';
import { reservationsKey, roomSearchQuery } from '../api/queries';
import type { Block, RoomOption } from '../api/types';
import { ErrorMessage, Message } from '../components/Message';
import { formatTime, todayInBusinessTz } from '../time';
import { useNow } from '../useNow';
import { CONFLICT_MESSAGE, isConflict } from './AgendaPage';
import styles from './RoomFinderPage.module.css';

const DURATIONS = [30, 60, 90, 120, 150, 180, 210, 240];
const PEOPLE_MESSAGE = 'Informe um número inteiro de pessoas, a partir de 1.';
const DATE_MESSAGE = 'Escolha hoje ou uma data futura.';

const hours = (minutes: number) => (minutes / 60).toLocaleString('pt-BR');
const blockLabel = (block: Block) =>
  `${formatTime(block.start)}–${formatTime(block.end)}`;

export function RoomFinderPage() {
  const today = todayInBusinessTz();
  const [peopleInput, setPeopleInput] = useState('');
  const [duration, setDuration] = useState(60);
  const [date, setDate] = useState(today);

  const people = Number(peopleInput);
  const peopleValid = Number.isInteger(people) && people >= 1;
  const dateValid = date >= today;

  return (
    <>
      <h1>Encontrar sala</h1>
      <div className={styles.controls}>
        <label>
          Pessoas
          <input
            type="number"
            min="1"
            step="1"
            value={peopleInput}
            onChange={(event) => setPeopleInput(event.target.value)}
          />
        </label>
        <label>
          Duração (máx. 4 h)
          <select
            value={duration}
            onChange={(event) => setDuration(Number(event.target.value))}
          >
            {DURATIONS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {hours(minutes)} h
              </option>
            ))}
          </select>
        </label>
        <label>
          Data
          <input
            type="date"
            min={today}
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>
      </div>
      {!peopleValid && (
        <Message tone={peopleInput === '' ? 'info' : 'error'}>
          {PEOPLE_MESSAGE}
        </Message>
      )}
      {!dateValid && <Message tone="error">{DATE_MESSAGE}</Message>}
      {peopleValid && dateValid && (
        <Results
          key={`${people}/${duration}/${date}`}
          people={people}
          duration={duration}
          date={date}
        />
      )}
    </>
  );
}

function Results({
  people,
  duration,
  date,
}: {
  people: number;
  duration: number;
  date: string;
}) {
  const queryClient = useQueryClient();
  const search = useQuery(roomSearchQuery(people, duration, date));
  const [selected, setSelected] = useState<string | null>(null);
  const now = useNow(1_000);
  const book = useMutation({
    mutationFn: createReservation,
    onSuccess: () => setSelected(null),
    onError: (error) => {
      if (isConflict(error)) setSelected(null);
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: reservationsKey }),
  });

  if (search.error) return <ErrorMessage error={search.error} />;
  if (!search.data) return <Message>Carregando…</Message>;

  const { outcome, largestCapacity } = search.data;
  const rooms = search.data.rooms
    .map((room) => ({
      ...room,
      blocks: room.blocks.filter((block) => block.start > now),
    }))
    .filter((room) => room.blocks.length > 0);

  function toggle(key: string) {
    book.reset();
    setSelected((current) => (current === key ? null : key));
  }

  return (
    <>
      <div className={styles.feedback}>
        {book.data && (
          <Message tone="success">
            Reserva confirmada: {book.data.resource.name},{' '}
            {blockLabel(book.data)}.
          </Message>
        )}
        {book.error && (
          <ErrorMessage error={book.error}>
            {isConflict(book.error) ? CONFLICT_MESSAGE : undefined}
          </ErrorMessage>
        )}
      </div>
      {outcome === 'NO_ROOM_FITS' ? (
        <Message>
          {largestCapacity === null
            ? 'Nenhuma sala com capacidade cadastrada.'
            : `Nenhuma sala comporta ${people} pessoas. A maior sala comporta ${largestCapacity} pessoas.`}
        </Message>
      ) : rooms.length === 0 ? (
        <Message>
          Nenhuma sala está livre por {hours(duration)} h neste dia. Tente uma
          duração menor ou outro dia.
        </Message>
      ) : (
        <ul className={styles.rooms}>
          {rooms.map((room) => (
            <RoomCard
              key={room.id}
              room={room}
              selected={selected}
              pending={book.isPending}
              onToggle={toggle}
              onConfirm={(block) =>
                book.mutate({ resourceId: room.id, ...block })
              }
            />
          ))}
        </ul>
      )}
    </>
  );
}

function RoomCard({
  room,
  selected,
  pending,
  onToggle,
  onConfirm,
}: {
  room: RoomOption;
  selected: string | null;
  pending: boolean;
  onToggle: (key: string) => void;
  onConfirm: (block: Block) => void;
}) {
  const keyOf = (block: Block) => `${room.id}/${block.start.getTime()}`;
  const chosen = room.blocks.find((block) => keyOf(block) === selected);

  return (
    <li className={styles.room}>
      <h2>{room.name}</h2>
      <p className={styles.meta}>
        {[`${room.capacity} pessoas`, room.location]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <div className={styles.blocks}>
        {room.blocks.map((block) => (
          <button
            key={block.start.getTime()}
            type="button"
            className={styles.block}
            aria-expanded={keyOf(block) === selected}
            onClick={() => onToggle(keyOf(block))}
          >
            {blockLabel(block)}
          </button>
        ))}
      </div>
      {chosen && (
        <div className={styles.confirm}>
          <span>
            Reservar <strong>{room.name}</strong>,{' '}
            <strong>{blockLabel(chosen)}</strong>?
          </span>
          <button
            type="button"
            className={styles.primary}
            disabled={pending}
            onClick={() => onConfirm(chosen)}
          >
            Confirmar
          </button>
        </div>
      )}
    </li>
  );
}
