export type ResourceType = 'ROOM' | 'EQUIPMENT';
export type ReservationStatus = 'CONFIRMED' | 'CANCELLED';
export type ReservationScope = 'upcoming' | 'past';

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface Resource {
  id: string;
  type: ResourceType;
  name: string;
  description: string | null;
  capacity: number | null;
  location: string | null;
}

export interface Reservation {
  id: string;
  resource: Pick<Resource, 'id' | 'name' | 'type'>;
  user: Pick<User, 'id' | 'name'>;
  start: Date;
  end: Date;
  status: ReservationStatus;
  createdAt: Date;
  cancelledAt: Date | null;
  seriesId: string | null;
}

export type SeriesRuleInput = {
  resourceId: string;
  /** "HH:mm" in São Paulo. */
  time: string;
  durationMinutes: number;
  /** 0 (Sunday) to 6. */
  weekday: number;
  /** "YYYY-MM-DD" */
  startDate: string;
} & (
  | { frequency: 'weekly' }
  /** -1 is the last one of the month. */
  | { frequency: 'monthly'; ordinal: 1 | 2 | 3 | 4 | -1 }
) &
  ({ count: number } | { until: string });

export interface SeriesOccurrence {
  date: string;
  start: Date;
  end: Date;
  conflict: boolean;
}

export interface SeriesPreview {
  problem: 'PAST_START' | 'TOO_LONG' | 'TOO_SHORT' | null;
  occurrences: SeriesOccurrence[];
}

export class ApiError extends Error {
  readonly statusCode: number;
  readonly error: string;
  readonly traceId: string | null;

  constructor(
    statusCode: number,
    error: string,
    message: string,
    traceId: string | null,
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.error = error;
    this.traceId = traceId;
  }
}
