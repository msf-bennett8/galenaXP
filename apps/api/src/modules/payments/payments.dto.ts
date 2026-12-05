import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RecordCashBody {
  @ApiProperty({ format: 'uuid' }) sessionId!: string;
  @ApiProperty() amountCents!: number;
  @ApiProperty({ format: 'uuid' }) idempotencyKey!: string;
}

export class InitiateMpesaBody {
  @ApiProperty({ format: 'uuid' }) sessionId!: string;
  @ApiProperty() amountCents!: number;
  @ApiProperty({ example: '254708374149' }) phoneNumber!: string;
  @ApiProperty({ format: 'uuid' }) idempotencyKey!: string;
}

export class PaymentResponse {
  @ApiProperty() id!: string;
  @ApiProperty() tenantId!: string;
  @ApiProperty() sessionId!: string;
  @ApiProperty() method!: string;
  @ApiProperty() amount!: number;
  @ApiProperty({ nullable: true, type: String }) mpesaReceipt!: string | null;
  @ApiProperty() idempotencyKey!: string;
  @ApiProperty() status!: string;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}

export class MpesaCallbackResponse {
  @ApiProperty() received!: boolean;
  @ApiPropertyOptional() unmatched?: boolean;
  @ApiPropertyOptional() duplicate?: boolean;
  @ApiPropertyOptional() paymentId?: string;
  @ApiPropertyOptional() status?: string;
}