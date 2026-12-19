import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LoungeStatusResponse {
  @ApiProperty({ example: 'OPEN' }) state!: string;
  @ApiProperty({ nullable: true, type: String }) message!: string | null;
  @ApiProperty({ nullable: true, type: String }) updatedBy!: string | null;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}

export class UpdateLoungeStatusBody {
  @ApiProperty({ enum: ['OPEN', 'CLOSED', 'OPENING_SOON', 'CLOSING_SOON'] })
  state!: 'OPEN' | 'CLOSED' | 'OPENING_SOON' | 'CLOSING_SOON';
  @ApiPropertyOptional({ example: 'Back in 15 minutes' })
  message?: string;
}
