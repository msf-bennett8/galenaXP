import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { PaymentsService } from './payments.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';

const cashSchema = z.object({ sessionId: z.string().uuid(), amountCents: z.number().int().positive(), idempotencyKey: z.string().uuid() });
const mpesaSchema = z.object({
  sessionId: z.string().uuid(),
  amountCents: z.number().int().positive(),
  phoneNumber: z.string().min(9),
  idempotencyKey: z.string().uuid(),
});

@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('cash')
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('attendant', 'admin', 'superadmin')
  cash(@Body() body: unknown) {
    return this.payments.recordCash(cashSchema.parse(body));
  }

  @Post('mpesa/initiate')
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('attendant', 'admin', 'superadmin')
  initiate(@Body() body: unknown) {
    return this.payments.initiateMpesa(mpesaSchema.parse(body));
  }

  @Post('webhooks/mpesa/stk')
  // No guard: Daraja calls this endpoint directly. Idempotency key binds the callback.
  callback(@Body() body: unknown) {
    return this.payments.handleMpesaCallback(body);
  }
}