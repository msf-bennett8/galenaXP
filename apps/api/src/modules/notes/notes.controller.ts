import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { NotesService } from './notes.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import type { AuthUser } from '../iam/roles';

const createSchema = z.object({
  roleScope: z.enum(['superadmin-private', 'superadmin-public', 'admin-private', 'admin-public']),
  content: z.string().min(1).max(10000),
  tags: z.array(z.string()).default([]),
});

const updateSchema = z.object({ content: z.string().min(1).max(10000) });

@Controller('notes')
@UseGuards(AdminJwtGuard, RolesGuard)
@RequireRoles('admin', 'superadmin')
export class NotesController {
  constructor(private readonly notes: NotesService) {}

  @Post()
  create(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed = createSchema.parse(body);
    return this.notes.create({ ...parsed, authorId: user.userId, role: user.role });
  }

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.notes.list(user);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed = updateSchema.parse(body);
    return this.notes.update(user, id, parsed.content);
  }

  @Delete(':id')
  delete(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.notes.delete(user, id);
  }
}