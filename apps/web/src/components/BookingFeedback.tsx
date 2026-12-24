import { isConflict, type useBooking } from '../useBooking';
import { ErrorMessage, Message } from './Message';

const CONFLICT_MESSAGE =
  'Este horário acabou de ser reservado por outra pessoa.';

export function BookingFeedback({
  book,
}: {
  book: ReturnType<typeof useBooking>;
}) {
  return (
    <>
      {book.isSuccess && <Message tone="success">Reserva confirmada</Message>}
      {book.error && (
        <ErrorMessage error={book.error}>
          {isConflict(book.error) ? CONFLICT_MESSAGE : undefined}
        </ErrorMessage>
      )}
    </>
  );
}
