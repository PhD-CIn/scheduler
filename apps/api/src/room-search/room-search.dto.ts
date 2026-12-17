import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';
import { DayQueryDto } from '../resources/resource.dto';

export class RoomSearchQueryDto extends DayQueryDto {
  /** @example 5 */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  people: number;

  /**
   * Minutes; 30 to 240 in 30-minute steps
   * @example 60
   */
  @Type(() => Number)
  @IsInt()
  duration: number;
}

class BlockDto {
  start: Date;
  end: Date;
}

class RoomOptionDto {
  id: string;
  name: string;
  capacity: number;
  location: string | null;
  blocks: BlockDto[];
}

export class RoomSearchResultDto {
  @ApiProperty({ enum: ['FOUND', 'NO_ROOM_FITS', 'NO_FREE_BLOCK'] })
  outcome: 'FOUND' | 'NO_ROOM_FITS' | 'NO_FREE_BLOCK';
  /** Largest registered room capacity, null when no room has one */
  largestCapacity: number | null;
  /** Empty unless outcome is FOUND */
  rooms: RoomOptionDto[];
}
