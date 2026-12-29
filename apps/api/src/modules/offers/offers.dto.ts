import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePresetBody {
  @ApiProperty({ example: 'EA FC Match' }) name!: string;
  @ApiProperty({ example: 15 }) durationMinutes!: number;
  @ApiPropertyOptional({ example: 2, description: 'Buffer minutes between sessions' }) bufferMinutes?: number;
  @ApiProperty({ example: 4000 }) price!: number;
  @ApiPropertyOptional() description?: string;
}

export class UpdatePresetBody {
  @ApiPropertyOptional({ example: 'EA FC Match', minLength: 1, maxLength: 50 })
  name?: string;
  @ApiPropertyOptional({ example: 15 }) durationMinutes?: number;
  @ApiPropertyOptional({ example: 2 }) bufferMinutes?: number;
  @ApiPropertyOptional({ example: 4000 }) price?: number;
  @ApiPropertyOptional({ example: 'Includes 1 round', nullable: true, type: String })
  description?: string | null;
}

export class PresetResponse {
  @ApiProperty() id!: string;
  @ApiProperty() tenantId!: string;
  @ApiProperty() name!: string;
  @ApiProperty() durationMinutes!: number;
  @ApiProperty() bufferMinutes!: number;
  @ApiProperty() price!: number;
  @ApiProperty({ nullable: true, type: String }) description!: string | null;
  @ApiProperty() active!: boolean;
  @ApiProperty() popular!: boolean;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}

export class SetPopularBody {
  @ApiProperty({ example: true }) popular!: boolean;
}

