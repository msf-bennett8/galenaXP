import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SubmitChecklistBody {
  @ApiProperty({ enum: ['opening', 'closing'] }) type!: 'opening' | 'closing';
  @ApiProperty({
    type: 'array',
    items: {
      type: 'object',
      properties: {
        key: { type: 'string' },
        label: { type: 'string' },
        done: { type: 'boolean' },
      },
      required: ['key', 'label', 'done'],
    },
  })
  items!: Array<{ key: string; label: string; done: boolean }>;
}

export class ChecklistResponse {
  @ApiProperty() id!: string;
  @ApiProperty() type!: string;
  @ApiProperty() attendantId!: string;
  @ApiProperty() itemsJson!: unknown;
  @ApiProperty({ format: 'date-time' }) completedAt!: string;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

export class TodayChecklistStatusResponse {
  @ApiProperty({ nullable: true, type: ChecklistResponse }) opening!: ChecklistResponse | null;
  @ApiProperty({ nullable: true, type: ChecklistResponse }) closing!: ChecklistResponse | null;
  @ApiProperty() openingItemsDone!: number;
  @ApiProperty() openingItemsTotal!: number;
  @ApiProperty() closingItemsDone!: number;
  @ApiProperty() closingItemsTotal!: number;
}
