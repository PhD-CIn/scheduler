import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/current-user.decorator';
import { ErrorDto } from '../common/error.dto';
import type { User } from '../generated/prisma/client';
import {
  CreatedSeriesDto,
  CreateSeriesDto,
  SeriesPreviewDto,
  SeriesRuleDto,
} from './series.dto';
import { SeriesService } from './series.service';

@ApiTags('reservation-series')
@Controller('reservation-series')
export class SeriesController {
  constructor(private readonly series: SeriesService) {}

  @Post('preview')
  @HttpCode(200)
  @ApiResponse({
    status: 400,
    type: ErrorDto,
    description: 'Invalid body, not a room or outside business hours',
  })
  @ApiResponse({
    status: 404,
    type: ErrorDto,
    description: 'Resource not found',
  })
  preview(@Body() dto: SeriesRuleDto): Promise<SeriesPreviewDto> {
    return this.series.preview(dto);
  }

  @Post()
  @ApiResponse({
    status: 400,
    type: ErrorDto,
    description:
      'Invalid body, not a room, outside business hours or date outside the pattern',
  })
  @ApiResponse({
    status: 404,
    type: ErrorDto,
    description: 'Resource not found',
  })
  @ApiResponse({
    status: 409,
    type: ErrorDto,
    description: 'A date overlaps a confirmed reservation; nothing is booked',
  })
  @ApiResponse({
    status: 422,
    type: ErrorDto,
    description: 'A date or the start date is in the past',
  })
  create(
    @CurrentUser() user: User,
    @Body() dto: CreateSeriesDto,
  ): Promise<CreatedSeriesDto> {
    return this.series.create(user, dto);
  }
}
