import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateTournamentBody {
  @ApiProperty() name!: string;
  @ApiProperty({ format: 'date-time' }) date!: string;
  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true, description: 'Set for a multi-day tournament; null/omit for single-day' })
  endDate?: string | null;
  @ApiPropertyOptional({ type: [Number], description: 'ISO weekdays 1–7 (empty → single-day)' })
  matchDays?: number[];
  @ApiProperty() entryFee!: number;
  @ApiPropertyOptional({ type: Number, minimum: 2, maximum: 128, nullable: true, description: 'Target/capacity — badge + hint only; not enforced' })
  numberOfTeams?: number | null;
  @ApiPropertyOptional({ type: Number, minimum: 1, maximum: 15, nullable: true, description: 'Minimum roster size a team must have to enter' })
  playersPerTeam?: number | null;
  @ApiPropertyOptional({ enum: ['player', 'team', 'both'], default: 'both' })
  entrantType?: 'player' | 'team' | 'both';
  @ApiPropertyOptional({ nullable: true, type: String })
  notes?: string | null;
}

export class UpdateTournamentBody {
  @ApiPropertyOptional() name?: string;
  @ApiPropertyOptional({ format: 'date-time' }) date?: string;
  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true }) endDate?: string | null;
  @ApiPropertyOptional({ type: [Number] }) matchDays?: number[];
  @ApiPropertyOptional() entryFee?: number;
  @ApiPropertyOptional({ type: Number, nullable: true }) numberOfTeams?: number | null;
  @ApiPropertyOptional({ type: Number, nullable: true }) playersPerTeam?: number | null;
  @ApiPropertyOptional({ enum: ['player', 'team', 'both'] }) entrantType?: 'player' | 'team' | 'both';
  @ApiPropertyOptional({ nullable: true, type: String }) notes?: string | null;
  @ApiPropertyOptional({ enum: ['upcoming', 'active', 'completed'] }) status?: string;
}

export class CreateTournamentRequestBody {
  @ApiProperty() name!: string;
  @ApiProperty({ format: 'date-time' }) date!: string;
  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true }) endDate?: string | null;
  @ApiPropertyOptional({ type: [Number] }) matchDays?: number[];
  @ApiProperty() entryFee!: number;
  @ApiPropertyOptional({ type: Number, nullable: true }) numberOfTeams?: number | null;
  @ApiPropertyOptional({ type: Number, nullable: true }) playersPerTeam?: number | null;
  @ApiPropertyOptional({ enum: ['player', 'team', 'both'], default: 'both' }) entrantType?: 'player' | 'team' | 'both';
  @ApiPropertyOptional({ nullable: true, type: String }) notes?: string | null;
}

export class RejectTournamentRequestBody {
  @ApiProperty({ example: 'Date clashes with the weekly league' }) reason!: string;
}

export class TournamentResponse {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ format: 'date-time' }) date!: string;
  @ApiProperty({ nullable: true, format: 'date-time', type: String }) endDate!: string | null;
  @ApiProperty({ type: [Number] }) matchDays!: number[];
  @ApiProperty() entryFee!: number;
  @ApiProperty({ nullable: true, type: Number }) numberOfTeams!: number | null;
  @ApiProperty({ nullable: true, type: Number }) playersPerTeam!: number | null;
  @ApiProperty({ enum: ['player', 'team', 'both'] }) entrantType!: string;
  @ApiProperty({ nullable: true, type: String }) notes!: string | null;
  @ApiProperty() status!: string;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

export class TournamentRequestResponse {
  @ApiProperty() id!: string;
  @ApiProperty() requesterId!: string;
  @ApiPropertyOptional({ nullable: true, type: String, description: 'Resolved requester username (players first, then staff)' })
  requesterName?: string | null;
  @ApiProperty() requesterRole!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ format: 'date-time' }) date!: string;
  @ApiProperty({ nullable: true, format: 'date-time', type: String }) endDate!: string | null;
  @ApiProperty({ type: [Number] }) matchDays!: number[];
  @ApiProperty() entryFee!: number;
  @ApiProperty({ nullable: true, type: Number }) numberOfTeams!: number | null;
  @ApiProperty({ nullable: true, type: Number }) playersPerTeam!: number | null;
  @ApiProperty({ enum: ['player', 'team', 'both'] }) entrantType!: string;
  @ApiProperty({ nullable: true, type: String }) notes!: string | null;
  @ApiProperty({ enum: ['PENDING', 'APPROVED', 'REJECTED'] }) status!: string;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) decidedAt!: string | null;
  @ApiProperty({ nullable: true, type: String }) decidedBy!: string | null;
  @ApiProperty({ nullable: true, type: String }) rejectionReason!: string | null;
  @ApiProperty({ nullable: true, type: String }) tournamentId!: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

export class EnterTournamentBody {
  @ApiProperty({ format: 'uuid' }) playerId!: string;
  @ApiPropertyOptional() paidEntryFee?: boolean;
}

export class EnterTournamentTeamBody {
  @ApiProperty({ format: 'uuid' }) teamId!: string;
  @ApiPropertyOptional() paidEntryFee?: boolean;
}

export class RecordResultBody {
  @ApiProperty() roundIndex!: number;
  @ApiProperty({ format: 'uuid' }) player1Id!: string;
  @ApiProperty({ format: 'uuid' }) player2Id!: string;
  @ApiProperty({ format: 'uuid' }) winnerId!: string;
}

export class TournamentTeamEntryResponse {
  @ApiProperty() id!: string;
  @ApiProperty() tournamentId!: string;
  @ApiProperty() teamId!: string;
  @ApiProperty({ nullable: true, type: String }) teamName!: string | null;
  @ApiPropertyOptional({ nullable: true, type: Number, description: 'Current member count of the entered team' })
  teamMemberCount?: number | null;
  @ApiPropertyOptional({ nullable: true, type: Number, description: 'Current member count of the entered team' })
  teamMemberCount?: number | null;
  @ApiProperty() status!: string;
  @ApiProperty() paidEntryFee!: boolean;
  @ApiPropertyOptional({ nullable: true, type: String, description: 'Staff user id when entered on behalf; null for captain self-entry' })
  enteredBy?: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

export class TournamentEntryResponse {
  @ApiProperty() id!: string;
  @ApiProperty() tournamentId!: string;
  @ApiProperty() playerId!: string;
  @ApiProperty({ nullable: true, type: String }) username!: string | null;
  @ApiProperty() paidEntryFee!: boolean;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

/**
 * Full detail shape returned by GET /tournaments/:id — same fields as
 * TournamentResponse plus the two entry lists (with resolved names).
 */
export class TournamentDetailResponse extends TournamentResponse {
  @ApiProperty({ type: [TournamentEntryResponse] }) entries!: TournamentEntryResponse[];
  @ApiProperty({ type: [TournamentTeamEntryResponse] }) teamEntries!: TournamentTeamEntryResponse[];
}

// ─── Bracket (Phase D) ───────────────────────────────────────────────────────

export class GenerateBracketBody {
  @ApiPropertyOptional({ enum: ['player', 'team'], description: 'Entrant kind; required only if the tournament has both player and team entries' })
  entrantType?: 'player' | 'team';
  @ApiPropertyOptional({ type: [String], description: 'Optional seeding order (entrant ids); defaults to registration order' })
  seedOrder?: string[];
  @ApiPropertyOptional({ description: 'Explicit confirmation to regenerate an empty bracket' })
  confirm?: boolean;
}

export class UpdateBracketMatchBody {
  @ApiPropertyOptional({ nullable: true, type: String }) roomLabel?: string | null;
  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' }) scheduledAt?: string | null;
  @ApiPropertyOptional({ enum: ['player', 'team'], nullable: true }) entrant1Type?: 'player' | 'team' | null;
  @ApiPropertyOptional({ nullable: true, type: String }) entrant1Id?: string | null;
  @ApiPropertyOptional({ enum: ['player', 'team'], nullable: true }) entrant2Type?: 'player' | 'team' | null;
  @ApiPropertyOptional({ nullable: true, type: String }) entrant2Id?: string | null;
  @ApiPropertyOptional({ nullable: true, type: String }) predictedWinnerId?: string | null;
  @ApiPropertyOptional({ enum: ['pending', 'ready', 'bye', 'cancelled'] }) status?: string;
}

export class RecordBracketResultBody {
  @ApiProperty({ format: 'uuid', description: 'Winner entrant id (must be one of the two entrants)' })
  winnerId!: string;
}

export class BracketMatchResponse {
  @ApiProperty() id!: string;
  @ApiProperty() tournamentId!: string;
  @ApiProperty() roundIndex!: number;
  @ApiProperty() slotIndex!: number;
  @ApiProperty({ nullable: true, type: String }) roundLabel!: string | null;
  @ApiProperty({ nullable: true, type: String }) roomLabel!: string | null;
  @ApiProperty({ enum: ['player', 'team'], nullable: true }) entrant1Type!: 'player' | 'team' | null;
  @ApiProperty({ nullable: true, type: String }) entrant1Id!: string | null;
  @ApiProperty({ nullable: true, type: String }) entrant1Name!: string | null;
  @ApiProperty({ enum: ['player', 'team'], nullable: true }) entrant2Type!: 'player' | 'team' | null;
  @ApiProperty({ nullable: true, type: String }) entrant2Id!: string | null;
  @ApiProperty({ nullable: true, type: String }) entrant2Name!: string | null;
  @ApiProperty({ nullable: true, type: String }) predictedWinnerId!: string | null;
  @ApiProperty({ nullable: true, type: String }) winnerId!: string | null;
  @ApiProperty({ enum: ['pending', 'ready', 'played', 'bye', 'cancelled'] }) status!: string;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) scheduledAt!: string | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) playedAt!: string | null;
}

export class BracketResponse {
  @ApiProperty({ enum: ['player', 'team'] }) entrantType!: 'player' | 'team';
  @ApiProperty() totalRounds!: number;
  @ApiProperty({ type: [BracketMatchResponse] }) matches!: BracketMatchResponse[];
}
