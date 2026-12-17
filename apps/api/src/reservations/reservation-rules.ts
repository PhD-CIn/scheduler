import { TZDate } from '@date-fns/tz';
import { isSameDay } from 'date-fns';

export const BUSINESS_TZ = 'America/Sao_Paulo';

const SLOT_MS = 30 * 60 * 1000;
const MAX_DURATION_MS = 4 * 60 * 60 * 1000;
const OPENING_MINUTE = 8 * 60;
const CLOSING_MINUTE = 20 * 60;

export const VIOLATIONS = {
  MISALIGNED: {
    status: 400,
    message: 'O início e o fim devem estar alinhados a blocos de 30 minutos',
  },
  INVALID_RANGE: { status: 400, message: 'O fim deve ser depois do início' },
  TOO_LONG: { status: 400, message: 'A reserva não pode passar de 4 horas' },
  OUTSIDE_BUSINESS_HOURS: {
    status: 400,
    message:
      'A reserva deve caber no horário de funcionamento (08:00-20:00, America/Sao_Paulo) em um único dia',
  },
  IN_THE_PAST: {
    status: 422,
    message: 'A reserva deve começar no futuro',
  },
  CONFLICT: {
    status: 409,
    message: 'O recurso já está reservado nesse horário',
  },
  NOT_OWNER: {
    status: 403,
    message: 'Somente quem fez a reserva pode cancelá-la',
  },
  NOT_CANCELLABLE: {
    status: 422,
    message:
      'Só é possível cancelar reservas confirmadas que ainda não começaram',
  },
  RESOURCE_NOT_FOUND: { status: 404, message: 'Recurso não encontrado' },
  RESERVATION_NOT_FOUND: { status: 404, message: 'Reserva não encontrada' },
  INVALID_DURATION: {
    status: 400,
    message:
      'A duração deve ficar entre 30 minutos e 4 horas, em blocos de 30 minutos',
  },
  DATE_IN_THE_PAST: {
    status: 422,
    message: 'A data da busca não pode estar no passado',
  },
} as const satisfies Record<string, { status: number; message: string }>;

export type RuleViolation = { kind: keyof typeof VIOLATIONS };

export interface CancellableReservation {
  userId: string;
  startAt: Date;
  status: 'CONFIRMED' | 'CANCELLED';
}

const isAligned = (date: Date) => date.getTime() % SLOT_MS === 0;

const minuteOfDay = (date: TZDate) => date.getHours() * 60 + date.getMinutes();

function withinBusinessHours(start: Date, end: Date): boolean {
  const localStart = new TZDate(start, BUSINESS_TZ);
  const localEnd = new TZDate(end, BUSINESS_TZ);
  return (
    isSameDay(localStart, localEnd) &&
    minuteOfDay(localStart) >= OPENING_MINUTE &&
    minuteOfDay(localEnd) <= CLOSING_MINUTE
  );
}

export function checkNewReservation(
  start: Date,
  end: Date,
  now: Date,
): RuleViolation | null {
  if (!isAligned(start) || !isAligned(end)) return { kind: 'MISALIGNED' };
  if (end <= start) return { kind: 'INVALID_RANGE' };
  if (end.getTime() - start.getTime() > MAX_DURATION_MS)
    return { kind: 'TOO_LONG' };
  if (!withinBusinessHours(start, end))
    return { kind: 'OUTSIDE_BUSINESS_HOURS' };
  if (start <= now) return { kind: 'IN_THE_PAST' };
  return null;
}

export function checkCancellation(
  reservation: CancellableReservation,
  userId: string,
  now: Date,
): RuleViolation | null {
  if (reservation.userId !== userId) return { kind: 'NOT_OWNER' };
  if (reservation.status !== 'CONFIRMED' || reservation.startAt <= now)
    return { kind: 'NOT_CANCELLABLE' };
  return null;
}

export function businessDayRange(date: string): { from: Date; to: Date } {
  const [year, month, day] = date.split('-').map(Number);
  return {
    from: new TZDate(year, month - 1, day, BUSINESS_TZ),
    to: new TZDate(year, month - 1, day + 1, BUSINESS_TZ),
  };
}
