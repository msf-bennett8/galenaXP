import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ReconciliationService } from './reconciliation.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import type { AuthUser } from '../iam/roles';
import { CloseShiftBody, ShiftReportResponse, GhostSessionResponse } from './reconciliation.dto';

const closeSchema = z.object({
  openingFloat: z.number().int().nonnegative(),
  mpesaTotal: z.number().int().nonnegative(),
  cashTotal: z.number().int().nonnegative(),
  expenses: z.number().int().nonnegative(),
  actualTotal: z.number().int().nonnegative(),
  idempotencyKey: z.string().uuid().optional(),
});

@ApiTags('reconciliation')
@ApiBearerAuth()
@Controller('reconciliation')
@UseGuards(AdminJwtGuard, RolesGuard)
export class ReconciliationController {
  constructor(private readonly recon: ReconciliationService) {}

  @Post('close-shift')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: CloseShiftBody })
  @ApiResponse({ status: 201, type: ShiftReportResponse })
  close(@Body() body: unknown, @CurrentUser() user: AuthUser): Promise<ShiftReportResponse> {
    return this.recon.closeShift({ ...closeSchema.parse(body), attendantId: user.userId }) as unknown as Promise<ShiftReportResponse>;
  }

  @Get('ghost-sessions')
  @RequireRoles('admin', 'superadmin')
  @ApiResponse({ status: 200, type: GhostSessionResponse, isArray: true })
  ghosts(): Promise<GhostSessionResponse[]> {
    return this.recon.detectGhostSessions() as unknown as Promise<GhostSessionResponse[]>;
  }

  @Get('recent')
  @RequireRoles('admin', 'superadmin')
  @ApiResponse({ status: 200, type: ShiftReportResponse, isArray: true })
  recent(): Promise<ShiftReportResponse[]> {
    return this.recon.listRecent() as unknown as Promise<ShiftReportResponse[]>;
  }
}