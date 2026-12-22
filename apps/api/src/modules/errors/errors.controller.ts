import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import { ErrorsService } from './errors.service';

@ApiTags('errors')
@ApiBearerAuth()
@Controller('errors')
@UseGuards(AdminJwtGuard, RolesGuard)
@RequireRoles('admin', 'superadmin')
export class ErrorsController {
  constructor(private readonly errors: ErrorsService) {}

  @Get('overview')
  @ApiResponse({ status: 200 })
  overview() {
    return this.errors.overview();
  }
}
