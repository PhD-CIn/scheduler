import { Injectable } from '@nestjs/common';
import { violationError } from '../common/rule-violation';
import { PrismaService } from '../prisma.service';
import { confirmedOverlap } from './overlap';
import { checkNewReservation } from './reservation-rules';
import {
  expandSeries,
  type SeriesRule,
  type SeriesViolation,
} from './series-rules';
import type {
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

@Injectable()
export class SeriesService {
  constructor(private readonly prisma: PrismaService) {}

  async preview(dto: SeriesRuleDto): Promise<SeriesPreviewDto> {
    const resource = await this.prisma.resource.findUnique({
      where: { id: dto.resourceId },
    });
    if (!resource) throw violationError({ kind: 'RESOURCE_NOT_FOUND' });
    if (resource.type !== 'ROOM') throw violationError({ kind: 'NOT_A_ROOM' });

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
}
