import { ApiProperty } from '@nestjs/swagger';

export class CreateNoteBody {
  @ApiProperty({ enum: ['superadmin-private', 'superadmin-public', 'admin-private', 'admin-public'] })
  roleScope!: 'superadmin-private' | 'superadmin-public' | 'admin-private' | 'admin-public';

  @ApiProperty() content!: string;

  @ApiProperty({ type: [String], default: [] })
  tags!: string[];
}

export class UpdateNoteBody {
  @ApiProperty() content!: string;
}

export class NoteResponse {
  @ApiProperty() id!: string;
  @ApiProperty() tenantId!: string;
  @ApiProperty() authorId!: string;
  @ApiProperty() roleScope!: string;
  @ApiProperty() content!: string;
  @ApiProperty({ type: [String] }) tags!: string[];
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}