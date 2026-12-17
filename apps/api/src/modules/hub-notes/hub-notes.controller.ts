import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { HubNotesService } from './hub-notes.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { OptionalAdminJwtGuard } from '../iam/optional-admin-jwt.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import type { AuthUser } from '../iam/roles';
import {
  CreateHubNoteSchema,
  UpdateHubNoteSchema,
  HubNoteListQuerySchema,
  type CreateHubNoteInput,
  type UpdateHubNoteInput,
  type HubNoteListQuery,
} from '@galena-xp/shared';
import { CreateHubNoteBody, UpdateHubNoteBody, HubNoteResponse } from './hub-notes.dto';

function parseListQuery(q: Record<string, unknown>): HubNoteListQuery {
  return HubNoteListQuerySchema.parse(q);
}

function isAdminRole(role: string | undefined): boolean {
  return role === 'admin' || role === 'superadmin';
}

/**
 * HubNotesController — 7 endpoints (GalenaHub parity).
 *
 *   GET    /api/v1/hub-notes                 optional  list (anon: PUBLIC only)
 *   GET    /api/v1/hub-notes/mine            auth      my personal notes
 *   GET    /api/v1/hub-notes/public/:slug    public    unauthenticated read by slug
 *   GET    /api/v1/hub-notes/:id             optional  single (respects scope)
 *   POST   /api/v1/hub-notes                 auth      create
 *   PATCH  /api/v1/hub-notes/:id             auth      update (author or admin)
 *   DELETE /api/v1/hub-notes/:id             auth      delete (author or admin)
 *
 * Route order: /mine and /public/:slug before /:id.
 */
@ApiTags('hub-notes')
@ApiBearerAuth()
@Controller('hub-notes')
export class HubNotesController {
  constructor(private readonly notes: HubNotesService) {}

  @Get()
  @UseGuards(OptionalAdminJwtGuard)
  @ApiResponse({ status: 200, type: HubNoteResponse, isArray: true })
  list(
    @Query() query: Record<string, unknown>,
    @Req() req: { user?: AuthUser },
  ) {
    const user = req.user;
    return this.notes.list(user?.userId ?? null, isAdminRole(user?.role), parseListQuery(query));
  }

  @Get('mine')
  @UseGuards(AdminJwtGuard)
  listMine(
    @Query() query: Record<string, unknown>,
    @CurrentUser() user: AuthUser,
  ) {
    return this.notes.listMine(user.userId, parseListQuery(query));
  }

  @Get('public/:slug')
  getByPublicSlug(@Param('slug') slug: string) {
    return this.notes.getByPublicSlug(slug);
  }

  @Get(':id')
  @UseGuards(OptionalAdminJwtGuard)
  getById(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() req: { user?: AuthUser },
  ) {
    const user = req.user;
    return this.notes.getById(user?.userId ?? null, isAdminRole(user?.role), id);
  }

  @Post()
  @UseGuards(AdminJwtGuard)
  @HttpCode(HttpStatus.CREATED)
  @ApiBody({ type: CreateHubNoteBody })
  @ApiResponse({ status: 201, type: HubNoteResponse })
  create(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed: CreateHubNoteInput = CreateHubNoteSchema.parse(body);
    return this.notes.create(user.userId, parsed);
  }

  @Patch(':id')
  @UseGuards(AdminJwtGuard)
  @ApiBody({ type: UpdateHubNoteBody })
  @ApiResponse({ status: 200, type: HubNoteResponse })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed: UpdateHubNoteInput = UpdateHubNoteSchema.parse(body);
    return this.notes.update(user.userId, isAdminRole(user.role), id, parsed);
  }

  @Delete(':id')
  @UseGuards(AdminJwtGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteById(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<void> {
    await this.notes.deleteById(user.userId, isAdminRole(user.role), id);
  }
}
