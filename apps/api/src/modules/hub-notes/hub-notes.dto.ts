import { ApiProperty } from '@nestjs/swagger';

export class CreateHubNoteBody {
  @ApiProperty() title!: string;
  @ApiProperty() body!: string;
  @ApiProperty({ enum: ['PERSONAL', 'TEAM', 'PUBLIC'], default: 'PERSONAL' })
  scope!: 'PERSONAL' | 'TEAM' | 'PUBLIC';
}

export class UpdateHubNoteBody {
  @ApiProperty({ required: false }) title?: string;
  @ApiProperty({ required: false }) body?: string;
  @ApiProperty({ enum: ['PERSONAL', 'TEAM', 'PUBLIC'], required: false })
  scope?: 'PERSONAL' | 'TEAM' | 'PUBLIC';
}

export class HubNoteResponse {
  @ApiProperty() id!: string;
  @ApiProperty() title!: string;
  @ApiProperty() body!: string;
  @ApiProperty() scope!: string;
  @ApiProperty({ nullable: true }) slug!: string | null;
  @ApiProperty() authorId!: string;
  @ApiProperty({ nullable: true }) authorName!: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}
