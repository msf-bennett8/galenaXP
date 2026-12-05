import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { HandoffService } from './handoff.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import type { AuthUser } from '../iam/roles';
import { CreateHandoffBody, HandoffResponse } from './handoff.dto';

const createSchema = z.object({
  content: z.string().min(1).max(5000),
  shiftDate: z.coerce.date(),
});

@ApiTags('handoff')
@ApiBearerAuth()
@Controller('handoff')
@UseGuards(AdminJwtGuard, RolesGuard)
export class HandoffController {
  constructor(private readonly handoff: HandoffService) {}

  @Post()
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: CreateHandoffBody })
  @ApiResponse({ status: 201, type: HandoffResponse })
  create(@Body() body: unknown, @CurrentUser() user: AuthUser): Promise<HandoffResponse> {
    const parsed = createSchema.parse(body);
    return this.handoff.create({ ...parsed, attendantId: user.userId }) as unknown as Promise<HandoffResponse>;
  }

  @Get('recent')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: HandoffResponse, isArray: true })
  recent(): Promise<HandoffResponse[]> {
    return this.handoff.recent() as unknown as Promise<HandoffResponse[]>;
  }
}