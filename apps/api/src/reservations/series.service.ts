import { TZDate } from '@date-fns/tz';
import { Injectable, Logger } from '@nestjs/common';
import { trace } from '@opentelemetry/api';
import { randomUUID } from 'node:crypto';
import { violationError } from '../common/rule-violation';
import type { User } from '../generated/prisma/client';
import { PrismaService } from '../prisma.service';
import { reservationMetrics } from '../telemetry/reservation-metrics';
import { confirmedOverlap } from './overlap';
import {
  reservationInclude,
  toReservationResponse,
} from './reservation.mapper';
import { BUSINESS_TZ, checkNewReservation } from './reservation-rules';
import {
  expandSeries,
  type SeriesRule,
  type SeriesViolation,
} from './series-rules';
import type {
  CreatedSeriesDto,
  CreateSeriesDto,
  SeriesBookingDto,
  SeriesPreviewDto,
  SeriesProblem,
  SeriesRuleDto,
} from './series.dto';

const PROBLEMS: Record<SeriesViolation['kind'], SeriesProblem> = {
  SERIES_START_IN_PAST: 'PAST_START',
  SERIES_TOO_LONG: 'TOO_LONG',
  SERIES_TOO_SHORT: 'TOO_SHORT',
};

function toSeriesRule(dto: SeriesRuleDto): SeriesRule {
  const [hours, minutes] = dto.time.split(':').map(Number);
  return {
    pattern:
      dto.frequency === 'weekly'
        ? { frequency: 'weekly', weekday: dto.weekday }
        : {
            frequency: 'monthly',
            weekday: dto.weekday,
            ordinal: dto.ordinal!,
          },
    minuteOfDay: hours * 60 + minutes,
    durationMinutes: dto.durationMinutes,
    startDate: dto.startDate,
    end: dto.count === undefined ? { until: dto.until! } : { count: dto.count },
  };
}

function toInstants(
  { date, time }: SeriesBookingDto,
  durationMinutes: number,
): { date: string; start: Date; end: Date } {
  const [year, month, day] = date.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);
  const start = new Date(
    new TZDate(year, month - 1, day, hours, minutes, BUSINESS_TZ).getTime(),
  );
  return {
    date,
    start,
    end: new Date(start.getTime() + durationMinutes * 60_000),
  };
}

@Injectable()
export class SeriesService {
  private readonly logger = new Logger(SeriesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async preview(dto: SeriesRuleDto): Promise<SeriesPreviewDto> {
    const resource = await this.findRoom(dto.resourceId);
    const now = new Date();
    const series = expandSeries(toSeriesRule(dto), now);
    if ('violation' in series) {
      return { problem: PROBLEMS[series.violation.kind], occurrences: [] };
    }
    for (const { start, end } of series.dates) {
      const violation = checkNewReservation(start, end, now);
      if (violation) throw violationError(violation);
    }

    const occurrences = await Promise.all(
      series.dates.map(async ({ date, start, end }) => {
        const overlapping = await this.prisma.reservation.findFirst({
          where: confirmedOverlap(resource.id, start, end),
          select: { id: true },
        });
        return { date, start, end, conflict: overlapping !== null };
      }),
    );
    return { problem: null, occurrences };
  }

  async create(user: User, dto: CreateSeriesDto): Promise<CreatedSeriesDto> {
    trace.getActiveSpan()?.setAttribute('resource.id', dto.resourceId);
    const resource = await this.findRoom(dto.resourceId);
    const attributes = { 'resource.type': resource.type };

    const now = new Date();
    const bookings = dto.bookings.map((booking) =>
      toInstants(booking, dto.durationMinutes),
    );
    for (const { start, end } of bookings) {
      const violation = checkNewReservation(start, end, now);
      if (violation) throw violationError(violation);
    }
    const series = expandSeries(toSeriesRule(dto), now);
    if ('violation' in series) throw violationError(series.violation);
    const dates = new Set(series.dates.map(({ date }) => date));
    const outside = bookings.find(({ date }) => !dates.has(date));
    if (outside) {
      const original = toInstants(
        { date: outside.date, time: dto.time },
        dto.durationMinutes,
      );
      throw violationError(
        checkNewReservation(original.start, original.end, now) ?? {
          kind: 'NOT_IN_SERIES',
        },
      );
    }

    const seriesId = randomUUID();
    const created = await this.prisma.$transaction(async (tx) => {
      for (const { start, end } of bookings) {
        const overlapping = await tx.reservation.findFirst({
          where: confirmedOverlap(resource.id, start, end),
          select: { id: true },
        });
        if (overlapping) return null;
      }
      const rows = [];
      for (const { start, end } of bookings) {
        rows.push(
          await tx.reservation.create({
            data: {
              resourceId: resource.id,
              userId: user.id,
              startAt: start,
              endAt: end,
              seriesId,
            },
            include: reservationInclude,
          }),
        );
      }
      return rows;
    });

    if (!created) {
      reservationMetrics.conflicts.add(1, attributes);
      this.logger.warn(
        { 'resource.id': resource.id, 'user.id': user.id },
        'Series conflict',
      );
      throw violationError({ kind: 'CONFLICT' });
    }

    trace.getActiveSpan()?.setAttribute('series.id', seriesId);
    reservationMetrics.created.add(created.length, attributes);
    this.logger.log(
      { 'series.id': seriesId, 'resource.id': resource.id, 'user.id': user.id },
      'Series created',
    );
    return { seriesId, reservations: created.map(toReservationResponse) };
  }

  private async findRoom(id: string) {
    const resource = await this.prisma.resource.findUnique({ where: { id } });
    if (!resource) throw violationError({ kind: 'RESOURCE_NOT_FOUND' });
    if (resource.type !== 'ROOM') throw violationError({ kind: 'NOT_A_ROOM' });
    return resource;
  }
}
