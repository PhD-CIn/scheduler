import { TZDate, tz } from '@date-fns/tz';
import { format } from 'date-fns';

export const BUSINESS_TZ = 'America/Sao_Paulo';

const inBusinessTz = { in: tz(BUSINESS_TZ) };

export const todayInBusinessTz = (now = new Date()) =>
  format(now, 'yyyy-MM-dd', inBusinessTz);

export const formatDate = (instant: Date) =>
  format(instant, 'dd/MM/yyyy', inBusinessTz);

export const formatTime = (instant: Date) =>
  format(instant, 'HH:mm', inBusinessTz);

export function atBusinessTime(
  date: string,
  minutesFromMidnight: number,
): Date {
  const [year, month, day] = date.split('-').map(Number);
  const hours = Math.floor(minutesFromMidnight / 60);
  return new Date(
    new TZDate(
      year,
      month - 1,
      day,
      hours,
      minutesFromMidnight % 60,
      BUSINESS_TZ,
    ).getTime(),
  );
}

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} minutos`;
  const whole = hours === 1 ? '1 hora' : `${hours} horas`;
  return rest === 0 ? whole : `${whole} e ${rest} minutos`;
}
