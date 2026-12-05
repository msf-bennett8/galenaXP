import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CloseShiftBody {
  @ApiProperty() openingFloat!: number;
  @ApiProperty() mpesaTotal!: number;
  @ApiProperty() cashTotal!: number;
  @ApiProperty() expenses!: number;
  @ApiProperty() actualTotal!: number;
  @ApiPropertyOptional({ format: 'uuid' }) idempotencyKey?: string;
}

export class ShiftReportResponse {
  @ApiProperty() id!: string;
  @ApiProperty() tenantId!: string;
  @ApiProperty() attendantId!: string;
  @ApiProperty() openingFloat!: number;
  @ApiProperty() mpesaTotal!: number;
  @ApiProperty() cashTotal!: number;
  @ApiProperty() expenses!: number;
  @ApiProperty() expectedTotal!: number;
  @ApiProperty() actualTotal!: number;
  @ApiProperty() variance!: number;
  @ApiProperty() status!: string;
  @ApiProperty({ nullable: true, type: String }) idempotencyKey!: string | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) closedAt!: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}

export class GhostSessionResponse {
  @ApiProperty() sessionId!: string;
  @ApiProperty() stationId!: string;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) startTime!: string | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) endTime!: string | null;
  @ApiProperty() paymentMethod!: string;
}