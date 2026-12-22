import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import { JobsService } from './jobs.service';

@ApiTags('jobs')
@ApiBearerAuth()
@Controller('jobs')
@UseGuards(AdminJwtGuard, RolesGuard)
@RequireRoles('admin', 'superadmin')
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Get('recent')
  @ApiResponse({ status: 200 })
  recent() {
    return this.jobs.recent();
  }
}
