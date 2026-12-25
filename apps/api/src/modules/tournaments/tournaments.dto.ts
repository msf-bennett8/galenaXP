import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateTournamentBody {
  @ApiProperty() name!: string;
  @ApiProperty({ format: 'date-time' }) date!: string;
  @ApiProperty() entryFee!: number;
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
  @ApiProperty() status!: string;
  @ApiProperty() paidEntryFee!: boolean;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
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
