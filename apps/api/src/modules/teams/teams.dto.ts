import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateTeamBody {
  @ApiProperty({ example: 'Estate XI' }) name!: string;
  @ApiProperty({ example: 'EX' }) tag!: string;
  @ApiPropertyOptional({ example: 'Friday knockout crew' }) description?: string;
  @ApiPropertyOptional({ enum: ['TOURNAMENT', 'LEAGUE'], default: 'TOURNAMENT' })
  kind?: 'TOURNAMENT' | 'LEAGUE';
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Captain Player id. Required for staff actors (attendant/admin/superadmin); players omit it (they are the captain).',
  })
  captainPlayerId?: string;
  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description:
      'Additional roster at creation time. Deduped against the captain; every id must be an active Player; capped by the team kind (7 TOURNAMENT / 12 LEAGUE).',
  })
  initialMemberIds?: string[];
}

export class UpdateTeamBody {
  @ApiPropertyOptional() name?: string;
  @ApiPropertyOptional() tag?: string;
  @ApiPropertyOptional() description?: string;
  @ApiPropertyOptional({ example: '#1A2B3C' }) primaryColor?: string;
  @ApiPropertyOptional({ example: '#F3F4F6' }) secondaryColor?: string;
  @ApiPropertyOptional({ format: 'url' }) crestUrl?: string;
  @ApiPropertyOptional({ minimum: 2, maximum: 12 }) maxMembers?: number;
  @ApiPropertyOptional({ format: 'uuid' }) homeStationId?: string;
}

export class AddTeamMemberBody {
  @ApiProperty({ format: 'uuid' }) playerId!: string;
}

export class CreateJoinRequestBody {
  @ApiPropertyOptional({ example: 'I play EA FC, want to join' }) message?: string;
}

export class RejectTeamBody {
  @ApiProperty({ example: 'Team name does not meet guidelines' }) reason!: string;
}

export class SaveTeamBody {
  @ApiPropertyOptional({ format: 'uuid' }) leagueId?: string;
}

export class TransferCaptainBody {
  @ApiProperty({ format: 'uuid' }) playerId!: string;
}

export class SetViceCaptainBody {
  @ApiProperty({ format: 'uuid' }) playerId!: string;
}

export class TeamMemberResponse {
  @ApiProperty() id!: string;
  @ApiProperty() playerId!: string;
  @ApiProperty() username!: string;
  @ApiProperty({ example: 'CAPTAIN', enum: ['CAPTAIN', 'VICE_CAPTAIN', 'MEMBER'] }) role!: string;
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

export class TeamApprovalLogResponse {
  @ApiProperty() id!: string;
  @ApiProperty() actorId!: string;
  @ApiProperty() actorRole!: string;
  @ApiProperty() action!: string;
  @ApiProperty({ nullable: true, type: String }) reason!: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

export class TeamLeagueRefResponse {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

export class TeamViewerResponse {
  @ApiProperty() isMember!: boolean;
  @ApiProperty() isCaptain!: boolean;
  @ApiProperty() isViceCaptain!: boolean;
  @ApiProperty() canManage!: boolean;
  @ApiProperty() canApprove!: boolean;
  @ApiProperty() canSave!: boolean;
  @ApiProperty() canTransferCaptain!: boolean;
  @ApiProperty() canDisband!: boolean;
}

export class TeamResponse {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() tag!: string;
  @ApiProperty({ nullable: true, type: String }) description!: string | null;
  @ApiProperty() creatorId!: string;
  @ApiProperty({ nullable: true, type: String }) creatorUsername!: string | null;
  @ApiProperty({ example: 'ACTIVE' }) status!: string;
  @ApiProperty({ enum: ['TOURNAMENT', 'LEAGUE'] }) kind!: string;
  @ApiProperty({ enum: ['PENDING', 'APPROVED', 'REJECTED'] }) approvalStatus!: string;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) approvedAt!: string | null;
  @ApiProperty({ nullable: true, type: String }) approvedBy!: string | null;
  @ApiProperty({ nullable: true, type: String }) rejectionReason!: string | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) expiresAt!: string | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) savedAt!: string | null;
  @ApiProperty({ nullable: true, type: String }) leagueId!: string | null;
  @ApiProperty({ nullable: true, type: TeamLeagueRefResponse }) league?: TeamLeagueRefResponse | null;
  @ApiProperty({ nullable: true, type: String }) primaryColor!: string | null;
  @ApiProperty({ nullable: true, type: String }) secondaryColor!: string | null;
  @ApiProperty({ nullable: true, type: String }) crestUrl!: string | null;
  @ApiProperty() maxMembers!: number;
  @ApiProperty({ nullable: true, type: String }) homeStationId!: string | null;
  @ApiProperty() memberCount!: number;
  @ApiPropertyOptional({
    enum: ['CAPTAIN', 'VICE_CAPTAIN', 'MEMBER'],
    nullable: true,
    description: 'Caller’s membership role in this team — populated on GET /teams?mine=true; null otherwise.',
  })
  viewerRole?: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

export class TeamDetailResponse extends TeamResponse {
  @ApiProperty({ type: [TeamMemberResponse] }) members!: TeamMemberResponse[];
  @ApiProperty({ type: [JoinRequestResponse], description: 'Pending requests — returned only to captain/vice/admin+' })
  joinRequests!: JoinRequestResponse[];
  @ApiProperty({ type: [TeamApprovalLogResponse], description: 'Approval audit — returned only to admin+' })
  approvalLogs!: TeamApprovalLogResponse[];
  @ApiProperty({ type: TeamViewerResponse }) viewer!: TeamViewerResponse;
}
