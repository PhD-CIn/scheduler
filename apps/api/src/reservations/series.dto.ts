import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDivisibleBy,
  IsIn,
  IsInt,
  IsISO8601,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateBy,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { ReservationDto } from './reservation.dto';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const HALF_HOUR = /^([01]\d|2[0-3]):(00|30)$/;
const FREQUENCIES = ['weekly', 'monthly'] as const;
const ORDINALS = [1, 2, 3, 4, -1] as const;
// Weekly dates in the longest series: 6 months.
const MAX_BOOKINGS = 27;

export class SeriesRuleDto {
  @IsUUID()
  resourceId: string;

  /**
   * Start time of every date, in America/Sao_Paulo
   * @example "15:00"
   */
  @Matches(HALF_HOUR, { message: 'time must be HH:mm on a 30-minute step' })
  time: string;

  /** @example 60 */
  @IsInt()
  @Min(30)
  @Max(240)
  @IsDivisibleBy(30)
  durationMinutes: number;

  @ApiProperty({ enum: FREQUENCIES })
  @IsIn(FREQUENCIES)
  frequency: (typeof FREQUENCIES)[number];

  /** 0 is Sunday */
  @IsInt()
  @Min(0)
  @Max(6)
  weekday: number;

  /** Monthly only; -1 is the last one of the month */
  @ApiPropertyOptional({ enum: ORDINALS })
  @ValidateIf((body: SeriesRuleDto) => body.frequency === 'monthly')
  @IsIn(ORDINALS)
  ordinal?: (typeof ORDINALS)[number];

  /** @example "2027-03-02" */
  @Matches(DATE, { message: 'startDate must be YYYY-MM-DD' })
  @IsISO8601({ strict: true }, { message: 'startDate must be a valid date' })
  startDate: string;

  /** Send exactly one of count and until */
  @ValidateIf(
    (body: SeriesRuleDto) =>
      body.count !== undefined || body.until === undefined,
  )
  @IsInt()
  @Min(1)
  count?: number;

  /** Last day, included */
  @ValidateIf((body: SeriesRuleDto) => body.until !== undefined)
  @Matches(DATE, { message: 'until must be YYYY-MM-DD' })
  @IsISO8601({ strict: true }, { message: 'until must be a valid date' })
  @ValidateBy({
    name: 'oneSeriesEnd',
    validator: {
      validate: (_value, args) =>
        (args!.object as SeriesRuleDto).count === undefined,
      defaultMessage: () => 'send count or until, not both',
    },
  })
  until?: string;
}

const PROBLEMS = ['PAST_START', 'TOO_LONG', 'TOO_SHORT'] as const;

export type SeriesProblem = (typeof PROBLEMS)[number];

export class SeriesOccurrenceDto {
  date: string;
  start: Date;
  end: Date;
  conflict: boolean;
}

export class SeriesPreviewDto {
  @ApiProperty({ enum: PROBLEMS, nullable: true })
  problem: SeriesProblem | null;
  occurrences: SeriesOccurrenceDto[];
}

export class SeriesBookingDto {
  /** @example "2027-03-02" */
  @Matches(DATE, { message: 'date must be YYYY-MM-DD' })
  @IsISO8601({ strict: true }, { message: 'date must be a valid date' })
  date: string;

  /**
   * The series time, or the block picked for this date
   * @example "15:00"
   */
  @Matches(HALF_HOUR, { message: 'time must be HH:mm on a 30-minute step' })
  time: string;
}

export class CreateSeriesDto extends SeriesRuleDto {
  /** The dates to book; a skipped date is left out */
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_BOOKINGS)
  // A null item reaches this check before the nested validation refuses it.
  @ArrayUnique((booking: SeriesBookingDto | null) => booking?.date, {
    message: 'each date can be booked only once',
  })
  @ValidateNested({ each: true })
  @Type(() => SeriesBookingDto)
  bookings: SeriesBookingDto[];
}

export class CreatedSeriesDto {
  seriesId: string;
  reservations: ReservationDto[];
}
