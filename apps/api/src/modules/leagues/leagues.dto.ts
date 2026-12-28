import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateLeagueBody {
  @ApiProperty({ example: 'Estate League 2027' }) name!: string;
  @ApiPropertyOptional({ example: 'S1' }) season?: string;
  @ApiPropertyOptional({ type: [Number], example: [1, 3, 5, 6, 7] }) matchDays?: number[];
  @ApiProperty({ example: '2027-01-05' }) startDate!: string;
  @ApiProperty({ example: '2027-03-31' }) endDate!: string;
  @ApiPropertyOptional({ default: 3 }) pointsWin?: number;
  @ApiPropertyOptional({ default: 1 }) pointsDraw?: number;
  @ApiPropertyOptional({ default: 0 }) pointsLoss?: number;
  @ApiPropertyOptional({ type: [String], example: ['GD', 'GF', 'H2H', 'NAME'] }) tieBreakers?: string[];
}

export class UpdateLeagueBody {
  @ApiPropertyOptional() name?: string;
  @ApiPropertyOptional() season?: string;
  @ApiPropertyOptional({ type: [Number] }) matchDays?: number[];
  @ApiPropertyOptional() startDate?: string;
  @ApiPropertyOptional() endDate?: string;
  @ApiPropertyOptional() pointsWin?: number;
  @ApiPropertyOptional() pointsDraw?: number;
  @ApiPropertyOptional() pointsLoss?: number;
  @ApiPropertyOptional({ type: [String] }) tieBreakers?: string[];
  @ApiPropertyOptional({ enum: ['draft', 'active', 'completed', 'archived'] }) status?: string;
}

export class AttachLeagueTeamBody {
  @ApiProperty({ format: 'uuid' }) teamId!: string;
}

export class GenerateFixturesBody {
  @ApiProperty({ example: true, description: 'Explicit confirmation for regeneration (cancels unplayed fixtures)' })
  confirm!: true;
  @ApiPropertyOptional({ default: true, description: 'Keep played fixtures; regenerate only unplayed' })
  keepPlayed?: boolean;
}

export class UpdateFixtureBody {
  @ApiPropertyOptional({ format: 'date-time' }) scheduledAt?: string;
  @ApiPropertyOptional({ enum: ['scheduled', 'postponed', 'cancelled'] }) status?: string;
  @ApiPropertyOptional({ description: 'Swap home and away teams' }) swapHomeAway?: boolean;
}

export class RecordFixtureResultBody {
  @ApiProperty({ example: 3 }) homeScore!: number;
  @ApiProperty({ example: 1 }) awayScore!: number;
  @ApiProperty({ format: 'uuid' }) idempotencyKey!: string;
}

export class LeagueTeamRefResponse {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() tag!: string;
  @ApiProperty({ nullable: true, type: String }) primaryColor!: string | null;
  @ApiProperty({ nullable: true, type: String }) secondaryColor!: string | null;
}

export class LeagueResponse {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ nullable: true, type: String }) season!: string | null;
  @ApiProperty({ type: [Number] }) matchDays!: number[];
  @ApiProperty({ format: 'date-time' }) startDate!: string;
  @ApiProperty({ format: 'date-time' }) endDate!: string;
  @ApiProperty() pointsWin!: number;
  @ApiProperty() pointsDraw!: number;
  @ApiProperty() pointsLoss!: number;
  @ApiProperty({ type: [String] }) tieBreakers!: string[];
  @ApiProperty() status!: string;
  @ApiProperty({ type: [LeagueTeamRefResponse] }) teams?: LeagueTeamRefResponse[];
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

export class FixtureResponse {
  @ApiProperty() id!: string;
  @ApiProperty() leagueId!: string;
  @ApiProperty() homeTeamId!: string;
  @ApiProperty() awayTeamId!: string;
  @ApiProperty({ nullable: true, type: LeagueTeamRefResponse }) homeTeam!: LeagueTeamRefResponse | null;
  @ApiProperty({ nullable: true, type: LeagueTeamRefResponse }) awayTeam!: LeagueTeamRefResponse | null;
  @ApiProperty({ format: 'date-time' }) scheduledAt!: string;
  @ApiProperty({ enum: ['scheduled', 'played', 'postponed', 'cancelled'] }) status!: string;
  @ApiProperty({ nullable: true, type: Number }) homeScore!: number | null;
  @ApiProperty({ nullable: true, type: Number }) awayScore!: number | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) playedAt!: string | null;
  @ApiProperty({ nullable: true, type: String }) recordedBy!: string | null;
  @ApiPropertyOptional({ nullable: true, type: Number, description: '1-based matchweek from the round-robin planner' })
  roundIndex?: number | null;
}

export class GenerateFixturesResponse {
  @ApiProperty() kept!: number;
  @ApiProperty() cancelled!: number;
  @ApiProperty() created!: number;
}

export class StandingRowResponse {
  @ApiProperty() teamId!: string;
  @ApiProperty() name!: string;
  @ApiProperty() tag!: string;
  @ApiProperty({ nullable: true, type: String }) primaryColor!: string | null;
  @ApiProperty({ nullable: true, type: String }) secondaryColor!: string | null;
  @ApiProperty() played!: number;
  @ApiProperty() won!: number;
  @ApiProperty() drawn!: number;
  @ApiProperty() lost!: number;
  @ApiProperty() goalsFor!: number;
  @ApiProperty() goalsAgainst!: number;
  @ApiProperty() goalDifference!: number;
  @ApiProperty() points!: number;
  @ApiProperty({ type: [String] }) form!: string[];
  @ApiProperty() position!: number;
}

// ─── League requests ────────────────────────────────────────────────────────

export class CreateLeagueRequestBody {
  @ApiProperty({ example: 'Estate League 2027' }) name!: string;
  @ApiPropertyOptional({ example: 'S1' }) season?: string;
  @ApiPropertyOptional({ type: [Number], example: [1, 3, 5, 6, 7] }) matchDays?: number[];
  @ApiProperty({ example: '2027-01-05' }) startDate!: string;
  @ApiProperty({ example: '2027-03-31' }) endDate!: string;
  @ApiPropertyOptional({ default: 3 }) pointsWin?: number;
  @ApiPropertyOptional({ default: 1 }) pointsDraw?: number;
  @ApiPropertyOptional({ default: 0 }) pointsLoss?: number;
  @ApiPropertyOptional({ type: [String], example: ['GD', 'GF', 'H2H', 'NAME'] }) tieBreakers?: string[];
  @ApiPropertyOptional({ nullable: true, type: String }) notes?: string | null;
}

export class RejectLeagueRequestBody {
  @ApiProperty({ example: 'Dates clash with the weekly tournament' }) reason!: string;
}

export class LeagueRequestResponse {
  @ApiProperty() id!: string;
  @ApiProperty() requesterId!: string;
  @ApiPropertyOptional({ nullable: true, type: String, description: 'Resolved requester username (players first, then staff)' })
  requesterName?: string | null;
  @ApiProperty() requesterRole!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ nullable: true, type: String }) season!: string | null;
  @ApiProperty({ type: [Number] }) matchDays!: number[];
  @ApiProperty({ format: 'date-time' }) startDate!: string;
  @ApiProperty({ format: 'date-time' }) endDate!: string;
  @ApiProperty() pointsWin!: number;
  @ApiProperty() pointsDraw!: number;
  @ApiProperty() pointsLoss!: number;
  @ApiProperty({ type: [String] }) tieBreakers!: string[];
  @ApiProperty({ nullable: true, type: String }) notes!: string | null;
  @ApiProperty({ enum: ['PENDING', 'APPROVED', 'REJECTED'] }) status!: string;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) decidedAt!: string | null;
  @ApiProperty({ nullable: true, type: String }) decidedBy!: string | null;
  @ApiProperty({ nullable: true, type: String }) rejectionReason!: string | null;
  @ApiProperty({ nullable: true, type: String }) leagueId!: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}
