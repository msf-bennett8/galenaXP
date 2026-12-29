import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class StartSessionBody {
  @ApiProperty({ format: 'uuid', example: '01186361-1997-4c83-9f50-dbf69a2595eb' })
  bookingId!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  idempotencyKey?: string;
}

export class EndSessionBody {
  @ApiProperty({ format: 'uuid' })
  sessionId!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  idempotencyKey?: string;
}

export class TagPaymentBody {
  @ApiProperty({ format: 'uuid' })
  sessionId!: string;

  @ApiProperty({ enum: ['mpesa', 'cash', 'split'] })
  method!: 'mpesa' | 'cash' | 'split';
}

export class SessionResponse {
  @ApiProperty() id!: string;
  @ApiProperty() tenantId!: string;
  @ApiProperty() stationId!: string;
  @ApiProperty({ nullable: true, type: String }) playerId!: string | null;
  @ApiProperty({ nullable: true, type: String }) bookingId!: string | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) startTime!: string | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) endTime!: string | null;
  @ApiProperty() paymentMethod!: string;
  @ApiProperty() amountMpesa!: number;
  @ApiProperty() amountCash!: number;
  @ApiProperty() status!: string;
  @ApiProperty({ nullable: true, type: String }) idempotencyKey!: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}

export class StartWalkInBody {
  @ApiProperty({ format: 'uuid' }) stationId!: string;
  @ApiProperty({ example: 15 }) durationMinutes!: number;
  @ApiPropertyOptional({ format: 'uuid' }) playerId?: string;
  @ApiPropertyOptional() presetName?: string;
  @ApiPropertyOptional() amountCents?: number;
  @ApiPropertyOptional({ enum: ['mpesa', 'cash', 'split'] }) paymentMethod?: 'mpesa' | 'cash' | 'split';
  @ApiPropertyOptional({ format: 'uuid' }) idempotencyKey?: string;
}