import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Response shape for `POST /iam/admin/me` — mirrors the `AuthUser` returned
 * by `AdminJwtGuard` after resolving the bearer token. Declared as a DTO so
 * the OpenAPI export (and therefore `apps/web/lib/api/schema.d.ts`) carries
 * the fields instead of `content?: never`.
 */
export class AuthUserDto {
  @ApiProperty() userId!: string;
  @ApiProperty() tenantId!: string;
  @ApiProperty({ enum: ['player', 'attendant', 'admin', 'superadmin'] })
  role!: 'player' | 'attendant' | 'admin' | 'superadmin';
  @ApiPropertyOptional() email?: string;
  @ApiPropertyOptional() username?: string;
}

/**
 * Response shape for `POST /iam/me` — the canonical session identity used by
 * `useCurrentUser()` and `TenantNavbar`. `userId` is the single source of
 * truth for the authenticated principal (never derived from username/email on
 * the client).
 */
export class SessionMeDto {
  @ApiProperty() userId!: string;
  @ApiProperty({ enum: ['player', 'attendant', 'admin', 'superadmin'] })
  role!: 'player' | 'attendant' | 'admin' | 'superadmin';
  @ApiPropertyOptional() email?: string;
  @ApiPropertyOptional() username?: string;
  @ApiProperty() impersonatingSuper!: boolean;
}
