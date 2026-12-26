import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePlayerBody {
  @ApiProperty() clerkUserId!: string;
  @ApiProperty({ format: 'email' }) email!: string;
  @ApiProperty({ example: 'player_one' }) username!: string;
  @ApiPropertyOptional() instagramHandle?: string;
}

export class CreateManagedPlayerBody {
  @ApiProperty({ example: 'brian_k' }) username!: string;
  @ApiProperty({ example: '4128', description: '4-digit PIN (see PLAYER_PIN_LENGTH)' }) pin!: string;
  @ApiProperty({ example: 'Jane K.' }) guardianName!: string;
  @ApiProperty({ example: '+254712345678' }) guardianPhone!: string;
  @ApiProperty({ example: true, description: 'Must be true — guardian consent given' }) consentGiven!: true;
  @ApiPropertyOptional({ example: 'verbal at counter, witnessed by attendant' }) consentMethod?: string;
  @ApiPropertyOptional({ example: true }) isMinor?: boolean;
  @ApiPropertyOptional() instagramHandle?: string;
}

export class UpdateManagedPlayerBody {
  @ApiPropertyOptional() username?: string;
  @ApiPropertyOptional() guardianName?: string;
  @ApiPropertyOptional() guardianPhone?: string;
  @ApiPropertyOptional() isMinor?: boolean;
  @ApiPropertyOptional() instagramHandle?: string;
}

export class ResetPlayerPinBody {
  @ApiProperty({ example: '4128' }) pin!: string;
}

export class ClaimManagedPlayerBody {
  @ApiProperty() clerkUserId!: string;
  @ApiProperty({ format: 'email' }) email!: string;
}

export class PlayerLoginBody {
  @ApiProperty({ example: 'brian_k' }) username!: string;
  @ApiProperty({ example: '4128' }) pin!: string;
}

export class PlayerSearchResponse {
  @ApiProperty() id!: string;
  @ApiProperty() username!: string;
  @ApiProperty({ nullable: true, type: String }) instagramHandle!: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

export class LeaderboardEntryResponse {
  @ApiProperty() id!: string;
  @ApiProperty() username!: string;
  // Legacy fields — kept for backward compatibility.
  @ApiProperty() wins!: number;
  @ApiProperty() losses!: number;
  @ApiProperty() draws!: number;
  @ApiProperty() total!: number;
  // Standings fields — industry-standard football-style columns.
  @ApiProperty() played!: number;
  @ApiProperty() won!: number;
  @ApiProperty() lost!: number;
  @ApiProperty() drawn!: number;
  @ApiProperty({ nullable: true, type: Number }) goalsFor!: number | null;
  @ApiProperty({ nullable: true, type: Number }) goalsAgainst!: number | null;
  @ApiProperty({ nullable: true, type: Number }) goalDifference!: number | null;
  @ApiProperty() points!: number;
  @ApiProperty({ type: [String], description: 'Last 5 results, most recent last' }) form!: string[];
}

export class PlayerResponse {
  @ApiProperty() id!: string;
  @ApiProperty() tenantId!: string;
  @ApiProperty({ nullable: true, type: String }) clerkUserId!: string | null;
  @ApiProperty({ nullable: true, type: String }) email!: string | null;
  @ApiProperty() username!: string;
  @ApiProperty({ nullable: true, type: String }) instagramHandle!: string | null;
  @ApiProperty() isManaged!: boolean;
  @ApiProperty({ nullable: true, type: String }) guardianName!: string | null;
  @ApiProperty({ nullable: true, type: String }) guardianPhone!: string | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) consentGivenAt!: string | null;
  @ApiProperty({ nullable: true, type: String }) consentMethod!: string | null;
  @ApiProperty() isMinor!: boolean;
  @ApiProperty({ example: 'ACTIVE' }) status!: string;
  @ApiProperty({ nullable: true, type: String }) statusReason!: string | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) statusChangedAt!: string | null;
  @ApiProperty({ nullable: true, type: String }) statusChangedBy!: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) deletedAt!: string | null;
}

export class UpdatePlayerStatusBody {
  @ApiProperty({ enum: ['ACTIVE', 'SUSPENDED', 'BANNED', 'DEACTIVATED'] }) status!: 'ACTIVE' | 'SUSPENDED' | 'BANNED' | 'DEACTIVATED';
  @ApiPropertyOptional({ example: 'Repeated no-shows' }) reason?: string;
}

export class PlayerAuditLogResponse {
  @ApiProperty() id!: string;
  @ApiProperty() actorId!: string;
  @ApiProperty() actorRole!: string;
  @ApiProperty() action!: string;
  @ApiProperty({ nullable: true, type: String }) reason!: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

export class UpdateMeBody {
  @ApiPropertyOptional({ example: 'Bennett' }) displayName?: string;
  @ApiPropertyOptional({ example: 'I main EA FC.' }) bio?: string;
  @ApiPropertyOptional({ example: '@bennett' }) instagramHandle?: string;
  @ApiPropertyOptional({ example: 'https://…/avatar.png' }) avatarUrl?: string;
}

export class PublicProfileResponse {
  @ApiProperty() id!: string;
  @ApiProperty() username!: string;
  @ApiProperty({ nullable: true, type: String }) displayName!: string | null;
  @ApiProperty({ nullable: true, type: String }) avatarUrl!: string | null;
  @ApiProperty({ nullable: true, type: String }) bio!: string | null;
  @ApiProperty({ nullable: true, type: String }) instagramHandle!: string | null;
  @ApiProperty() isManaged!: boolean;
  @ApiProperty() isMinor!: boolean;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

export class SelfProfileResponse extends PublicProfileResponse {
  @ApiProperty({ nullable: true, type: String }) email!: string | null;
  @ApiProperty({ nullable: true, type: String }) phone!: string | null;
  @ApiProperty({ nullable: true, type: String }) guardianName!: string | null;
  @ApiProperty({ nullable: true, type: String }) guardianPhone!: string | null;
  @ApiProperty({ nullable: true, type: String }) consentGivenAt!: string | null;
  @ApiProperty({ nullable: true, type: String }) consentMethod!: string | null;
  @ApiProperty() status!: string;
  @ApiProperty({ nullable: true, type: String }) deletionRequestedAt!: string | null;
}

export class ProfileStatsResponse {
  @ApiProperty() matchesPlayed!: number;
  @ApiProperty() wins!: number;
  @ApiProperty() losses!: number;
  @ApiProperty() draws!: number;
  @ApiProperty() winRate!: number;
  @ApiProperty({ nullable: true, type: Number }) rank!: number | null;
  @ApiProperty() totalRanked!: number;
  @ApiProperty() followersCount!: number;
  @ApiProperty() followingCount!: number;
}

export class ProfileTeamResponse {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() tag!: string;
  @ApiProperty() role!: string;
  @ApiProperty({ format: 'date-time' }) joinedAt!: string;
}

export class ProfileTournamentResponse {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ format: 'date-time' }) date!: string;
  @ApiProperty() status!: string;
  @ApiProperty() entryFee!: number;
  @ApiProperty() paidEntryFee!: boolean;
}

export class SuggestedPlayerResponse {
  @ApiProperty() id!: string;
  @ApiProperty() username!: string;
  @ApiProperty({ nullable: true, type: String }) displayName!: string | null;
  @ApiProperty({ nullable: true, type: String }) avatarUrl!: string | null;
}
