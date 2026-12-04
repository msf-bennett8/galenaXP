import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { ReconciliationService } from './reconciliation.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import type { AuthUser } from '../iam/roles';

const closeSchema = z.object({
  openingFloat: z.number().int().nonnegative(),
  mpesaTotal: z.number().int().nonnegative(),
  cashTotal: z.number().int().nonnegative(),
  expenses: z.number().int().nonnegative(),
  actualTotal: z.number().int().nonnegative(),
  idempotencyKey: z.string().uuid().optional(),
});

@Controller('reconciliation')
@UseGuards(AdminJwtGuard, RolesGuard)
export class ReconciliationController {
  constructor(private readonly recon: ReconciliationService) {}

  @Post('close-shift')
  @RequireRoles('attendant', 'admin', 'superadmin')
  close(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.recon.closeShift({ ...closeSchema.parse(body), attendantId: user.userId });
  }

  @Get('ghost-sessions')
  @RequireRoles('admin', 'superadmin')
  ghosts() {
    return this.recon.detectGhostSessions();
  }

  @Get('recent')
  @RequireRoles('admin', 'superadmin')
  recent() {
    return this.recon.listRecent();
  }
}