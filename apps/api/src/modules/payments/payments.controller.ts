import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { PaymentsService } from './payments.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import type { AuthUser } from '../iam/roles';
import {
  RecordCashBody,
  InitiateMpesaBody,
  PaymentResponse,
  MpesaCallbackResponse,
  MyPaymentsResponse,
  TodayPaymentsSummary,
} from './payments.dto';

const cashSchema = z.object({
  sessionId: z.string().uuid(),
  amountCents: z.number().int().positive(),
  idempotencyKey: z.string().uuid(),
});
const mpesaSchema = z.object({
  sessionId: z.string().uuid(),
  amountCents: z.number().int().positive(),
  phoneNumber: z.string().min(9),
  idempotencyKey: z.string().uuid(),
});

@ApiTags('payments')
@ApiBearerAuth()
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('cash')
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: RecordCashBody })
  @ApiResponse({ status: 201, type: PaymentResponse })
  cash(@Body() body: unknown): Promise<PaymentResponse> {
    return this.payments.recordCash(cashSchema.parse(body)) as unknown as Promise<PaymentResponse>;
  }

  @Post('mpesa/initiate')
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: InitiateMpesaBody })
  @ApiResponse({ status: 201, type: PaymentResponse })
  initiate(@Body() body: unknown): Promise<PaymentResponse> {
    return this.payments.initiateMpesa(mpesaSchema.parse(body)) as unknown as Promise<PaymentResponse>;
  }

  @Post('webhooks/mpesa/stk')
  @ApiResponse({ status: 201, type: MpesaCallbackResponse })
  callback(@Body() body: unknown): Promise<MpesaCallbackResponse> {
    return this.payments.handleMpesaCallback(body) as unknown as Promise<MpesaCallbackResponse>;
  }

  @Get('mine')
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('player', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: MyPaymentsResponse })
  mine(@CurrentUser() user: AuthUser): Promise<MyPaymentsResponse> {
    return this.payments.mine(user.userId) as unknown as Promise<MyPaymentsResponse>;
  }

  /** Today's confirmed payments, totals per method — for the Pilot Ledger. */
  @Get('today-summary')
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: TodayPaymentsSummary })
  todaySummary(): Promise<TodayPaymentsSummary> {
    return this.payments.todaySummary() as unknown as Promise<TodayPaymentsSummary>;
  }
}
