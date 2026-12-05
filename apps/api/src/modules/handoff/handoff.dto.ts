import { ApiProperty } from '@nestjs/swagger';

export class CreateHandoffBody {
  @ApiProperty() content!: string;
  @ApiProperty({ format: 'date-time' }) shiftDate!: string;
}

export class HandoffResponse {
  @ApiProperty() id!: string;
  @ApiProperty() tenantId!: string;
  @ApiProperty() attendantId!: string;
  @ApiProperty() content!: string;
  @ApiProperty({ format: 'date-time' }) shiftDate!: string;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}