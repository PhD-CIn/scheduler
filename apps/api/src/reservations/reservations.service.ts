import { Injectable, Logger } from '@nestjs/common';
import { trace } from '@opentelemetry/api';
import { violationError } from '../common/rule-violation';
import type { User } from '../generated/prisma/client';
import { PrismaService } from '../prisma.service';
import { reservationMetrics } from '../telemetry/reservation-metrics';
import { confirmedOverlap } from './overlap';
import {
  CreateReservationDto,
  ReservationDto,
  ReservationScope,
} from './reservation.dto';
import {
  reservationInclude,
  toReservationResponse,
} from './reservation.mapper';
import { checkCancellation, checkNewReservation } from './reservation-rules';

const SCOPES = {
  [ReservationScope.Upcoming]: (now: Date) => ({
    where: { endAt: { gt: now } },
    orderBy: { startAt: 'asc' as const },
  }),
  [ReservationScope.Past]: (now: Date) => ({
    where: { endAt: { lte: now } },
    orderBy: { startAt: 'desc' as const },
  }),
};

@Injectable()
export class ReservationsService {
  private readonly logger = new Logger(ReservationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(user: User, dto: CreateReservationDto): Promise<ReservationDto> {
    const start = new Date(dto.start);
    const end = new Date(dto.end);
    trace.getActiveSpan()?.setAttribute('resource.id', dto.resourceId);

    const violation = checkNewReservation(start, end, new Date());
    if (violation) throw violationError(violation);

    const resource = await this.prisma.resource.findUnique({
      where: { id: dto.resourceId },
    });
    if (!resource) throw violationError({ kind: 'RESOURCE_NOT_FOUND' });
    const attributes = { 'resource.type': resource.type };

    const created = await this.prisma.$transaction(async (tx) => {
      const overlapping = await tx.reservation.findFirst({
        where: confirmedOverlap(resource.id, start, end),
        select: { id: true },
      });
      if (overlapping) return null;
      return tx.reservation.create({
        data: {
          resourceId: resource.id,
          userId: user.id,
          startAt: start,
          endAt: end,
        },
        include: reservationInclude,
      });
    });

    if (!created) {
      reservationMetrics.conflicts.add(1, attributes);
      this.logger.warn(
        { 'resource.id': resource.id, 'user.id': user.id, start, end },
        'Reservation conflict',
      );
      throw violationError({ kind: 'CONFLICT' });
    }

    trace.getActiveSpan()?.setAttribute('reservation.id', created.id);
    reservationMetrics.created.add(1, attributes);
    this.logger.log(
      {
        'reservation.id': created.id,
        'resource.id': resource.id,
        'user.id': user.id,
      },
      'Reservation created',
    );
    return toReservationResponse(created);
  }

  async listMine(
    user: User,
    scope: ReservationScope,
  ): Promise<ReservationDto[]> {
    const { where, orderBy } = SCOPES[scope](new Date());
    const rows = await this.prisma.reservation.findMany({
      where: { userId: user.id, ...where },
      include: reservationInclude,
      orderBy,
    });
    return rows.map(toReservationResponse);
  }

  async cancel(user: User, id: string): Promise<ReservationDto> {
    trace.getActiveSpan()?.setAttribute('reservation.id', id);
    const cancelled = await this.prisma.$transaction(async (tx) => {
      const reservation = await tx.reservation.findUnique({ where: { id } });
      if (!reservation) throw violationError({ kind: 'RESERVATION_NOT_FOUND' });
      const now = new Date();
      const violation = checkCancellation(reservation, user.id, now);
      if (violation) throw violationError(violation);
      return tx.reservation.update({
        where: { id },
        data: { status: 'CANCELLED', cancelledAt: now },
        include: reservationInclude,
      });
    });

    trace.getActiveSpan()?.setAttribute('resource.id', cancelled.resourceId);
    reservationMetrics.cancelled.add(1, {
      'resource.type': cancelled.resource.type,
    });
    this.logger.log(
      {
        'reservation.id': id,
        'resource.id': cancelled.resourceId,
        'user.id': user.id,
      },
      'Reservation cancelled',
    );
    return toReservationResponse(cancelled);
  }

  async cancelSeries(user: User, seriesId: string): Promise<ReservationDto[]> {
    trace.getActiveSpan()?.setAttribute('series.id', seriesId);
    const cancelled = await this.prisma.$transaction(async (tx) => {
      const series = await tx.reservation.findMany({
        where: { seriesId },
        include: reservationInclude,
        orderBy: { startAt: 'asc' },
      });
      if (series.length === 0)
        throw violationError({ kind: 'SERIES_NOT_FOUND' });
      if (series[0].userId !== user.id)
        throw violationError({ kind: 'NOT_OWNER' });
      const now = new Date();
      const pending = series.filter(
        (reservation) => !checkCancellation(reservation, user.id, now),
      );
      if (pending.length === 0)
        throw violationError({ kind: 'NOT_CANCELLABLE' });
      const data = { status: 'CANCELLED' as const, cancelledAt: now };
      await tx.reservation.updateMany({
        where: { id: { in: pending.map(({ id }) => id) } },
        data,
      });
      return pending.map((reservation) => ({ ...reservation, ...data }));
    });

    const [{ resourceId, resource }] = cancelled;
    trace.getActiveSpan()?.setAttribute('resource.id', resourceId);
    reservationMetrics.cancelled.add(cancelled.length, {
      'resource.type': resource.type,
    });
    this.logger.log(
      {
        'series.id': seriesId,
        'resource.id': resourceId,
        'user.id': user.id,
      },
      'Series cancelled',
    );
    return cancelled.map(toReservationResponse);
  }
}
