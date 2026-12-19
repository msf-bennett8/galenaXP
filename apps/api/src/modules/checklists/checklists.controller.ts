import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ChecklistsService } from './checklists.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import type { AuthUser } from '../iam/roles';
import { submitChecklistSchema } from '@galena-xp/shared';
import {
  SubmitChecklistBody,
  ChecklistResponse,
  TodayChecklistStatusResponse,
} from './checklists.dto';

@ApiTags('checklists')
@ApiBearerAuth()
@Controller('checklists')
@UseGuards(AdminJwtGuard, RolesGuard)
export class ChecklistsController {
  constructor(private readonly checklists: ChecklistsService) {}

  @Get()
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiQuery({ name: 'type', required: false, enum: ['opening', 'closing'] })
  @ApiQuery({ name: 'date', required: false, type: String, description: 'ISO date (YYYY-MM-DD)' })
  @ApiResponse({ status: 200, type: ChecklistResponse, isArray: true })
  list(@Query('type') type?: string, @Query('date') date?: string) {
    return this.checklists.list(type, date);
  }

  @Get('today')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: TodayChecklistStatusResponse })
  today() {
    return this.checklists.todayStatus();
  }

  @Post()
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: SubmitChecklistBody })
  @ApiResponse({ status: 201, type: ChecklistResponse })
  submit(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.checklists.submit(user.userId, submitChecklistSchema.parse(body));
  }
}
