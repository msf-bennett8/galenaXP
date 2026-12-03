import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { HandoffService } from './handoff.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import type { AuthUser } from '../iam/roles';

const createSchema = z.object({
  content: z.string().min(1).max(5000),
  shiftDate: z.coerce.date(),
});

@Controller('handoff')
@UseGuards(AdminJwtGuard, RolesGuard)
export class HandoffController {
  constructor(private readonly handoff: HandoffService) {}

  @Post()
  @RequireRoles('attendant', 'admin', 'superadmin')
  create(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed = createSchema.parse(body);
    return this.handoff.create({ ...parsed, attendantId: user.userId });
  }

  @Get('recent')
  @RequireRoles('attendant', 'admin', 'superadmin')
  recent() {
    return this.handoff.recent();
  }
}