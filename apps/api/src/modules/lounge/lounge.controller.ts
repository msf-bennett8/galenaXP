import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { LoungeService } from './lounge.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import type { AuthUser } from '../iam/roles';
import { updateLoungeStatusSchema } from '@galena-xp/shared';
import { LoungeStatusResponse, UpdateLoungeStatusBody } from './lounge.dto';

@ApiTags('lounge')
@Controller('lounge')
export class LoungeController {
  constructor(private readonly lounge: LoungeService) {}

  @Get('status')
  @ApiResponse({ status: 200, type: LoungeStatusResponse })
  get() {
    return this.lounge.get();
  }

  @Put('status')
  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: UpdateLoungeStatusBody })
  @ApiResponse({ status: 200, type: LoungeStatusResponse })
  update(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.lounge.update(user.userId, updateLoungeStatusSchema.parse(body));
  }
}
