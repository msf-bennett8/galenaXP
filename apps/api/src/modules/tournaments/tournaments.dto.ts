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

export class RecordResultBody {
  @ApiProperty() roundIndex!: number;
  @ApiProperty({ format: 'uuid' }) player1Id!: string;
  @ApiProperty({ format: 'uuid' }) player2Id!: string;
  @ApiProperty({ format: 'uuid' }) winnerId!: string;
}
