import { Controller, Get } from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { StatusService } from './status.service';
import { StatusSummaryResponse } from './status.dto';

@ApiTags('status')
@Controller('status')
export class StatusController {
  constructor(private readonly status: StatusService) {}

  @Get('issues')
  @ApiResponse({ status: 200, type: StatusSummaryResponse })
  issues(): Promise<StatusSummaryResponse> {
    return this.status.getPublicIssues() as unknown as Promise<StatusSummaryResponse>;
  }
}
