import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { HelpdeskService } from './helpdesk.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import type { AuthUser } from '../iam/roles';
import { CreateTicketBody, TicketResponse, UpdateTicketStatusBody } from './helpdesk.dto';

const createSchema = z.object({
  category: z.enum(['bug', 'misconduct', 'abuse', 'other']),
  subject: z.string().min(3).max(120),
  body: z.string().min(5).max(5000),
});

const updateSchema = z.object({
  status: z.enum(['open', 'in-progress', 'resolved', 'closed']),
});

@ApiTags('helpdesk')
@ApiBearerAuth()
@Controller('helpdesk')
@UseGuards(AdminJwtGuard, RolesGuard)
export class HelpdeskController {
  constructor(private readonly helpdesk: HelpdeskService) {}

  @Post('tickets')
  @RequireRoles('attendant', 'admin', 'superadmin', 'player')
  @ApiBody({ type: CreateTicketBody })
  @ApiResponse({ status: 201, type: TicketResponse })
  create(@Body() body: unknown, @CurrentUser() user: AuthUser): Promise<TicketResponse> {
    const parsed = createSchema.parse(body);
    return this.helpdesk.create({ ...parsed, reporterId: user.userId }) as unknown as Promise<TicketResponse>;
  }

  @Get('tickets')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: TicketResponse, isArray: true })
  list(): Promise<TicketResponse[]> {
    return this.helpdesk.list() as unknown as Promise<TicketResponse[]>;
  }

  @Patch('tickets/:id')
  @RequireRoles('admin', 'superadmin')
  @ApiBody({ type: UpdateTicketStatusBody })
  @ApiResponse({ status: 200, type: TicketResponse })
  update(@Param('id') id: string, @Body() body: unknown): Promise<TicketResponse> {
    const parsed = updateSchema.parse(body);
    return this.helpdesk.updateStatus(id, parsed.status) as unknown as Promise<TicketResponse>;
  }
}
