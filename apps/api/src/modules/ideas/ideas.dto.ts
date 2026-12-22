import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateIdeaBody {
  @ApiProperty() title!: string;
  @ApiProperty() body!: string;
  @ApiPropertyOptional({ enum: ['superadmin-private', 'superadmin-public', 'admin-private', 'admin-public'] })
  roleScope?: string;
  @ApiPropertyOptional({ type: [String] })
  tags?: string[];
}

export class UpdateIdeaStatusBody {
  @ApiProperty({ enum: ['OPEN', 'PLANNED', 'DONE', 'REJECTED'] })
  status!: 'OPEN' | 'PLANNED' | 'DONE' | 'REJECTED';
}

export class IdeaResponse {
  @ApiProperty() id!: string;
  @ApiProperty() title!: string;
  @ApiProperty() body!: string;
  @ApiProperty() status!: string;
  @ApiProperty() roleScope!: string;
  @ApiProperty() authorId!: string;
  @ApiProperty({ type: [String] }) tags!: string[];
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}
