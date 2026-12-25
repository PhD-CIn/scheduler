import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { ErrorDto } from '../common/error.dto';
import { SeriesPreviewDto, SeriesRuleDto } from './series.dto';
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
}
