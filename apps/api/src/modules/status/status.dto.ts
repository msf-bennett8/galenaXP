import { ApiProperty } from '@nestjs/swagger';

export class StatusIssueResponse {
  @ApiProperty() id!: string;
  @ApiProperty() description!: string;
  @ApiProperty() status!: string;
  @ApiProperty({ nullable: true, type: String }) resolvedAt!: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

export class StatusSummaryResponse {
  @ApiProperty({ type: [StatusIssueResponse] }) addressed!: StatusIssueResponse[];
  @ApiProperty({ type: [StatusIssueResponse] }) pending!: StatusIssueResponse[];
  @ApiProperty() addressedCount!: number;
  @ApiProperty() pendingCount!: number;
}
