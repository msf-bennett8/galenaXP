import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { createIdeaSchema, updateIdeaStatusSchema } from '@galena-xp/shared';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import type { AuthUser } from '../iam/roles';
import { IdeasService } from './ideas.service';
import { CreateIdeaBody, IdeaResponse, UpdateIdeaStatusBody } from './ideas.dto';

@ApiTags('ideas')
@ApiBearerAuth()
@Controller('ideas')
@UseGuards(AdminJwtGuard, RolesGuard)
@RequireRoles('admin', 'superadmin')
export class IdeasController {
  constructor(private readonly ideas: IdeasService) {}

  @Get()
  @ApiResponse({ status: 200, type: IdeaResponse, isArray: true })
  list(@CurrentUser() user: AuthUser) {
    return this.ideas.list(user);
  }

  @Post()
  @ApiBody({ type: CreateIdeaBody })
  @ApiResponse({ status: 201, type: IdeaResponse })
  create(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed = createIdeaSchema.parse(body);
    return this.ideas.create(user.userId, user, parsed);
  }

  @Patch(':id/status')
  @ApiBody({ type: UpdateIdeaStatusBody })
  @ApiResponse({ status: 200, type: IdeaResponse })
  updateStatus(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed = updateIdeaStatusSchema.parse(body);
    return this.ideas.updateStatus(id, user, parsed.status);
  }

  @Delete(':id')
  @ApiResponse({ status: 200, type: IdeaResponse })
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.ideas.softDelete(id, user);
  }
}
