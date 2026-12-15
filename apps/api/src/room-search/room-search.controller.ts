import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { violationError } from '../common/rule-violation';
import { PrismaService } from '../prisma.service';
import { businessDayRange } from '../reservations/reservation-rules';
import { RoomSearchQueryDto, RoomSearchResultDto } from './room-search.dto';
import { checkRoomSearch, findRoomOptions } from './room-search.rules';

@ApiTags('rooms')
@Controller('rooms')
export class RoomSearchController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('search')
  async search(
    @Query() query: RoomSearchQueryDto,
  ): Promise<RoomSearchResultDto> {
    const now = new Date();
    const violation = checkRoomSearch(query, now);
    if (violation) throw violationError(violation);

    const rooms = await this.prisma.resource.findMany({
      where: { type: 'ROOM' },
      select: {
        id: true,
        type: true,
        name: true,
        capacity: true,
        location: true,
      },
    });
    const { from, to } = businessDayRange(query.date);
    const busy = await this.prisma.reservation.findMany({
      where: {
        resourceId: { in: rooms.map((room) => room.id) },
        status: 'CONFIRMED',
        startAt: { lt: to },
        endAt: { gt: from },
      },
      select: { resourceId: true, startAt: true, endAt: true },
    });
    return findRoomOptions(rooms, busy, query, now);
  }
}
