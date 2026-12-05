import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePlayerBody {
  @ApiProperty() clerkUserId!: string;
  @ApiProperty({ format: 'email' }) email!: string;
  @ApiProperty({ example: 'player_one' }) username!: string;
  @ApiPropertyOptional() instagramHandle?: string;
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
  @ApiProperty() wins!: number;
  @ApiProperty() losses!: number;
  @ApiProperty() draws!: number;
  @ApiProperty() total!: number;
}

export class PlayerResponse {
  @ApiProperty() id!: string;
  @ApiProperty() tenantId!: string;
  @ApiProperty({ nullable: true, type: String }) clerkUserId!: string | null;
  @ApiProperty() email!: string;
  @ApiProperty() username!: string;
  @ApiProperty({ nullable: true, type: String }) instagramHandle!: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) deletedAt!: string | null;
}