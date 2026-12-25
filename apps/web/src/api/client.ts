import { getCurrentUserId } from './currentUser';
import {
  ApiError,
  type Reservation,
  type ReservationScope,
  type Resource,
  type ResourceType,
  type SeriesPreview,
  type SeriesRuleInput,
  type User,
} from './types';

type ReservationJson = Omit<
  Reservation,
  'start' | 'end' | 'createdAt' | 'cancelledAt'
> & {
  start: string;
  end: string;
  createdAt: string;
  cancelledAt: string | null;
};

async function request<T>(
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = {};
  const userId = getCurrentUserId();
  if (userId) headers['X-User-Id'] = userId;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) throw toApiError(response, json);
  return json as T;
}

function toApiError(response: Response, json: unknown): ApiError {
  const body = (
    typeof json === 'object' && json !== null ? json : {}
  ) as Record<string, unknown>;
  const message = Array.isArray(body.message)
    ? body.message.join('; ')
    : body.message;
  return new ApiError(
    response.status,
    typeof body.error === 'string' ? body.error : response.statusText,
    typeof message === 'string' ? message : `Erro ${response.status}`,
    typeof body.traceId === 'string' ? body.traceId : null,
  );
}

function toReservation(json: ReservationJson): Reservation {
  return {
    ...json,
    start: new Date(json.start),
    end: new Date(json.end),
    createdAt: new Date(json.createdAt),
    cancelledAt: json.cancelledAt === null ? null : new Date(json.cancelledAt),
  };
}

export function getUsers() {
  return request<User[]>('GET', '/users');
}

export function getResources(type?: ResourceType) {
  return request<Resource[]>(
    'GET',
    type ? `/resources?type=${type}` : '/resources',
  );
}

export async function getResourceReservations(
  resourceId: string,
  date: string,
) {
  const reservations = await request<ReservationJson[]>(
    'GET',
    `/resources/${encodeURIComponent(resourceId)}/reservations?date=${date}`,
  );
  return reservations.map(toReservation);
}

export async function createReservation(input: {
  resourceId: string;
  start: Date;
  end: Date;
}) {
  return toReservation(
    await request<ReservationJson>('POST', '/reservations', {
      resourceId: input.resourceId,
      start: input.start.toISOString(),
      end: input.end.toISOString(),
    }),
  );
}

export async function getMyReservations(scope: ReservationScope) {
  const reservations = await request<ReservationJson[]>(
    'GET',
    `/me/reservations?scope=${scope}`,
  );
  return reservations.map(toReservation);
}

export async function cancelReservation(id: string) {
  return toReservation(
    await request<ReservationJson>(
      'POST',
      `/reservations/${encodeURIComponent(id)}/cancel`,
    ),
  );
}

export async function previewSeries(
  rule: SeriesRuleInput,
): Promise<SeriesPreview> {
  const preview = await request<{
    problem: SeriesPreview['problem'];
    occurrences: {
      date: string;
      start: string;
      end: string;
      conflict: boolean;
    }[];
  }>('POST', '/reservation-series/preview', rule);
  return {
    problem: preview.problem,
    occurrences: preview.occurrences.map((occurrence) => ({
      ...occurrence,
      start: new Date(occurrence.start),
      end: new Date(occurrence.end),
    })),
  };
}

export async function createSeries(
  rule: SeriesRuleInput,
  bookings: { date: string; time: string }[],
) {
  const created = await request<{
    seriesId: string;
    reservations: ReservationJson[];
  }>('POST', '/reservation-series', { ...rule, bookings });
  return {
    seriesId: created.seriesId,
    reservations: created.reservations.map(toReservation),
  };
}

export async function cancelSeries(seriesId: string) {
  const cancelled = await request<ReservationJson[]>(
    'POST',
    `/reservation-series/${encodeURIComponent(seriesId)}/cancel`,
  );
  return cancelled.map(toReservation);
}
