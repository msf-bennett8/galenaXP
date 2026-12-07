import { ApiProperty } from '@nestjs/swagger';

export class CreateTicketBody {
  @ApiProperty({ enum: ['bug', 'misconduct', 'abuse', 'other'] }) category!: string;
  @ApiProperty() subject!: string;
  @ApiProperty() body!: string;
}

export class UpdateTicketStatusBody {
  @ApiProperty({ enum: ['open', 'in-progress', 'resolved', 'closed'] }) status!: string;
}

export class TicketResponse {
  @ApiProperty() id!: string;
  @ApiProperty() tenantId!: string;
  @ApiProperty() reporterId!: string;
  @ApiProperty() category!: string;
  @ApiProperty() subject!: string;
  @ApiProperty() body!: string;
  @ApiProperty() status!: string;
  @ApiProperty({ nullable: true, type: String }) resolvedAt!: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}
