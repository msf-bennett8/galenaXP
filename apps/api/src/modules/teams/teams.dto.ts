import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateTeamBody {
  @ApiProperty({ example: 'Estate XI' }) name!: string;
  @ApiProperty({ example: 'EX' }) tag!: string;
  @ApiPropertyOptional({ example: 'Friday knockout crew' }) description?: string;
}

export class UpdateTeamBody {
  @ApiPropertyOptional() name?: string;
  @ApiPropertyOptional() tag?: string;
  @ApiPropertyOptional() description?: string;
}

export class AddTeamMemberBody {
  @ApiProperty({ format: 'uuid' }) playerId!: string;
}

export class CreateJoinRequestBody {
  @ApiPropertyOptional({ example: 'I play EA FC, want to join' }) message?: string;
}

export class TeamMemberResponse {
  @ApiProperty() id!: string;
  @ApiProperty() playerId!: string;
  @ApiProperty() username!: string;
  @ApiProperty({ example: 'CAPTAIN' }) role!: string;
  @ApiProperty({ format: 'date-time' }) joinedAt!: string;
}

export class JoinRequestResponse {
  @ApiProperty() id!: string;
  @ApiProperty() playerId!: string;
  @ApiProperty() username!: string;
  @ApiProperty({ nullable: true, type: String }) message!: string | null;
  @ApiProperty({ example: 'PENDING' }) status!: string;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

export class TeamResponse {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() tag!: string;
  @ApiProperty({ nullable: true, type: String }) description!: string | null;
  @ApiProperty() creatorId!: string;
  @ApiProperty({ nullable: true, type: String }) creatorUsername!: string | null;
  @ApiProperty({ example: 'ACTIVE' }) status!: string;
  @ApiProperty() memberCount!: number;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

export class TeamDetailResponse extends TeamResponse {
  @ApiProperty({ type: [TeamMemberResponse] }) members!: TeamMemberResponse[];
  @ApiProperty({ type: [JoinRequestResponse], description: 'Pending requests — returned only to captain/admin+' })
  joinRequests!: JoinRequestResponse[];
}
