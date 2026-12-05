import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { NotesService } from './notes.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import type { AuthUser } from '../iam/roles';
import { CreateNoteBody, UpdateNoteBody, NoteResponse } from './notes.dto';

const createSchema = z.object({
  roleScope: z.enum(['superadmin-private', 'superadmin-public', 'admin-private', 'admin-public']),
  content: z.string().min(1).max(10000),
  tags: z.array(z.string()).default([]),
});

const updateSchema = z.object({ content: z.string().min(1).max(10000) });

@ApiTags('notes')
@ApiBearerAuth()
@Controller('notes')
@UseGuards(AdminJwtGuard, RolesGuard)
@RequireRoles('admin', 'superadmin')
export class NotesController {
  constructor(private readonly notes: NotesService) {}

  @Post()
  @ApiBody({ type: CreateNoteBody })
  @ApiResponse({ status: 201, type: NoteResponse })
  create(@Body() body: unknown, @CurrentUser() user: AuthUser): Promise<NoteResponse> {
    const parsed = createSchema.parse(body);
    return this.notes.create({ ...parsed, authorId: user.userId, role: user.role }) as unknown as Promise<NoteResponse>;
  }

  @Get()
  @ApiResponse({ status: 200, type: NoteResponse, isArray: true })
  list(@CurrentUser() user: AuthUser): Promise<NoteResponse[]> {
    return this.notes.list(user) as unknown as Promise<NoteResponse[]>;
  }

  @Patch(':id')
  @ApiBody({ type: UpdateNoteBody })
  @ApiResponse({ status: 200, type: NoteResponse })
  update(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser): Promise<NoteResponse> {
    const parsed = updateSchema.parse(body);
    return this.notes.update(user, id, parsed.content) as unknown as Promise<NoteResponse>;
  }

  @Delete(':id')
  @ApiResponse({ status: 200, type: NoteResponse })
  delete(@Param('id') id: string, @CurrentUser() user: AuthUser): Promise<NoteResponse> {
    return this.notes.delete(user, id) as unknown as Promise<NoteResponse>;
  }
}