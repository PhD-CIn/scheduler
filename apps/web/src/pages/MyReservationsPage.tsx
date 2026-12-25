import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { cancelReservation, cancelSeries } from '../api/client';
import { myReservationsQuery, reservationsKey } from '../api/queries';
import type { ReservationScope } from '../api/types';
import { ErrorMessage, Message } from '../components/Message';
import { formatDate, formatTime } from '../time';
import { useNow } from '../useNow';
import styles from './MyReservationsPage.module.css';

const TABS: { scope: ReservationScope; label: string; empty: string }[] = [
  {
    scope: 'upcoming',
    label: 'Próximas',
    empty: 'Você não tem reservas próximas.',
  },
  {
    scope: 'past',
    label: 'Anteriores',
    empty: 'Você não tem reservas anteriores.',
  },
];

export function MyReservationsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState(TABS[0]);
  const reservations = useQuery(myReservationsQuery(tab.scope));
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: reservationsKey });
  const cancel = useMutation({
    mutationFn: cancelReservation,
    onSettled: refresh,
  });
  const cancelFuture = useMutation({
    mutationFn: cancelSeries,
    onSettled: refresh,
  });
  const cancelling = cancel.isPending || cancelFuture.isPending;
  const cancelError = cancel.error ?? cancelFuture.error;
  const resetCancel = () => {
    cancel.reset();
    cancelFuture.reset();
  };
  const now = useNow();

  return (
    <>
      <h1>Minhas reservas</h1>
      <div className={styles.tabs} role="tablist">
        {TABS.map((option) => (
          <button
            key={option.scope}
            type="button"
            role="tab"
            aria-selected={option === tab}
            onClick={() => {
              resetCancel();
              setTab(option);
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
      {cancelError && <ErrorMessage error={cancelError} />}
      {reservations.error ? (
        <ErrorMessage error={reservations.error}>
          Não foi possível carregar suas reservas.
        </ErrorMessage>
      ) : !reservations.data ? (
        <Message>Carregando…</Message>
      ) : reservations.data.length === 0 ? (
        <Message>{tab.empty}</Message>
      ) : (
        <ul className={styles.list}>
          {reservations.data.map((reservation) => {
            const { seriesId } = reservation;
            const cancellable =
              reservation.status === 'CONFIRMED' && reservation.start > now;
            return (
              <li key={reservation.id} className={styles.item}>
                <div>
                  <strong>{reservation.resource.name}</strong>
                  <span className={styles.when}>
                    {formatDate(reservation.start)} ·{' '}
                    {formatTime(reservation.start)}–
                    {formatTime(reservation.end)}
                  </span>
                </div>
                {seriesId && <span className={styles.series}>Série</span>}
                {reservation.status === 'CANCELLED' && (
                  <span className={styles.badge}>Cancelada</span>
                )}
                {cancellable && (
                  <button
                    type="button"
                    disabled={cancelling}
                    onClick={() => {
                      if (
                        window.confirm(
                          `Cancelar a reserva de ${reservation.resource.name}?`,
                        )
                      ) {
                        resetCancel();
                        cancel.mutate(reservation.id);
                      }
                    }}
                  >
                    Cancelar
                  </button>
                )}
                {cancellable && seriesId && (
                  <button
                    type="button"
                    disabled={cancelling}
                    onClick={() => {
                      if (
                        window.confirm(
                          'Cancelar todas as datas futuras desta série?',
                        )
                      ) {
                        resetCancel();
                        cancelFuture.mutate(seriesId);
                      }
                    }}
                  >
                    Cancelar datas futuras
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
