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
  Res,
  UseGuards,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import type { AuthUser } from '../iam/roles';
import {
  AddHubMemberSchema,
  AddHubReactionSchema,
  CreateHubConversationSchema,
  DeleteHubConversationSchema,
  DeleteHubMessageSchema,
  EditHubMessageSchema,
  HubMessageListQuerySchema,
  HubSearchUsersQuerySchema,
  LeaveHubConversationSchema,
  MarkHubConversationReadSchema,
  RemoveHubMemberSchema,
  RemoveHubReactionSchema,
  SendHubMessageSchema,
  SetHubMemberRoleSchema,
  UpdateHubConversationSchema,
  type AddHubMemberInput,
  type AddHubReactionInput,
  type CreateHubConversationInput,
  type DeleteHubMessageInput,
  type EditHubMessageInput,
  type HubMessageListQuery,
  type HubSearchUsersQuery,
  type MarkHubConversationReadInput,
  type RemoveHubReactionInput,
  type SendHubMessageInput,
  type SetHubMemberRoleInput,
  type UpdateHubConversationInput,
} from '@galena-xp/shared';
import { HubMessagesService } from './hub-messages.service';
import { HubMessagesEvents } from './hub-messages.events';

/**
 * HubMessagesController — REST mirror of Hub's tRPC messages router (16 procedures)
 * plus the SSE stream. All endpoints require auth (AdminJwtGuard: staff JWT or
 * Clerk player JWT).
 *
 * Route order matters: `/search/users` and `/stream` are declared BEFORE `:id`.
 */
@ApiTags('hub-messages')
@ApiBearerAuth()
@Controller('hub-messages')
@UseGuards(AdminJwtGuard)
export class HubMessagesController {
  constructor(
    private readonly messages: HubMessagesService,
    private readonly events: HubMessagesEvents,
  ) {}

  // ─── Conversations ────────────────────────────────────────────────────
  @Get('conversations')
  listConversations(@CurrentUser() user: AuthUser) {
    return this.messages.listConversations(user.userId);
  }

  @Post('conversations')
  @HttpCode(HttpStatus.CREATED)
  createConversation(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed: CreateHubConversationInput = CreateHubConversationSchema.parse(body);
    return this.messages.createConversation(user.userId, parsed);
  }

  @Get('conversations/:id')
  getConversation(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthUser) {
    return this.messages.getConversation(user.userId, id);
  }

  @Patch('conversations/:id')
  updateConversation(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed: UpdateHubConversationInput = UpdateHubConversationSchema.parse({
      ...(body as Record<string, unknown>),
      conversationId: id,
    });
    return this.messages.updateConversation(user.userId, parsed);
  }

  @Post('conversations/:id/members')
  addMember(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed: AddHubMemberInput = AddHubMemberSchema.parse({
      ...(body as Record<string, unknown>),
      conversationId: id,
    });
    return this.messages.addMember(user.userId, parsed);
  }

  @Delete('conversations/:id/members/:userId')
  removeMember(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('userId', new ParseUUIDPipe()) userId: string,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed: AddHubMemberInput = RemoveHubMemberSchema.parse({
      conversationId: id,
      userId,
    });
    return this.messages.removeMember(user.userId, parsed);
  }

  @Post('conversations/:id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  async markRead(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthUser) {
    const parsed: MarkHubConversationReadInput = MarkHubConversationReadSchema.parse({
      conversationId: id,
    });
    await this.messages.markRead(user.userId, parsed);
  }

  @Post('conversations/:id/leave')
  @HttpCode(HttpStatus.NO_CONTENT)
  async leave(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthUser) {
    LeaveHubConversationSchema.parse({ conversationId: id });
    await this.messages.leaveConversation(user.userId, id);
  }

  @Delete('conversations/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteConversation(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthUser) {
    DeleteHubConversationSchema.parse({ conversationId: id });
    await this.messages.deleteConversation(user.userId, id);
  }

  @Patch('conversations/:id/members/:userId/role')
  setMemberRole(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('userId', new ParseUUIDPipe()) userId: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed: SetHubMemberRoleInput = SetHubMemberRoleSchema.parse({
      ...(body as Record<string, unknown>),
      conversationId: id,
      userId,
    });
    return this.messages.setMemberRole(user.userId, parsed);
  }

  // ─── Messages ─────────────────────────────────────────────────────────
  @Get('conversations/:id/messages')
  listMessages(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: Record<string, unknown>,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed: HubMessageListQuery = HubMessageListQuerySchema.parse({
      ...query,
      conversationId: id,
    });
    return this.messages.listMessages(user.userId, parsed);
  }

  @Post('messages')
  @HttpCode(HttpStatus.CREATED)
  sendMessage(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed: SendHubMessageInput = SendHubMessageSchema.parse(body);
    return this.messages.sendMessage(user.userId, parsed);
  }

  @Patch('messages/:id')
  editMessage(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed: EditHubMessageInput = EditHubMessageSchema.parse({
      ...(body as Record<string, unknown>),
      messageId: id,
    });
    return this.messages.editMessage(user.userId, parsed);
  }

  @Delete('messages/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteMessage(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthUser) {
    const parsed: DeleteHubMessageInput = DeleteHubMessageSchema.parse({ messageId: id });
    await this.messages.deleteMessage(user.userId, parsed);
  }

  @Post('messages/:id/reactions')
  addReaction(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed: AddHubReactionInput = AddHubReactionSchema.parse({
      ...(body as Record<string, unknown>),
      messageId: id,
    });
    return this.messages.addReaction(user.userId, parsed);
  }

  @Delete('messages/:id/reactions/:emoji')
  removeReaction(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('emoji') emoji: string,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed: RemoveHubReactionInput = RemoveHubReactionSchema.parse({
      messageId: id,
      emoji,
    });
    return this.messages.removeReaction(user.userId, parsed);
  }

  // ─── Search users ─────────────────────────────────────────────────────
  @Get('search/users')
  searchUsers(@Query() query: Record<string, unknown>, @CurrentUser() user: AuthUser) {
    const parsed: HubSearchUsersQuery = HubSearchUsersQuerySchema.parse(query);
    return this.messages.searchUsers(user.userId, parsed);
  }

  // ─── SSE stream ───────────────────────────────────────────────────────
  @Get('stream')
  async stream(
    @Req() req: FastifyRequest & { user?: AuthUser },
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const user = req.user;
    if (!user) {
      reply.status(401).send({ error: 'Unauthorized' });
      return;
    }

    reply.raw.setHeader('Content-Type', 'text/event-stream');
    reply.raw.setHeader('Cache-Control', 'no-cache, no-transform');
    reply.raw.setHeader('Connection', 'keep-alive');
    reply.raw.setHeader('X-Accel-Buffering', 'no');
    reply.raw.flushHeaders?.();
    reply.raw.write(': connected\n\n');

    let ids: string[] = [];
    try {
      const conversations = await this.messages.listConversations(user.userId);
      ids = conversations.map((c) => c.id);
    } catch {
      reply.raw.write(`event: error\ndata: ${JSON.stringify({ code: 'STREAM_INIT_FAILED' })}\n\n`);
    }

    const unsubscribe = this.events.subscribe(user.userId, reply, ids);
    const heartbeat = setInterval(() => {
      try {
        reply.raw.write(': heartbeat\n\n');
      } catch {
        /* client gone */
      }
    }, 25_000);

    const cleanup = () => {
      clearInterval(heartbeat);
      unsubscribe();
    };

    req.raw.on('close', cleanup);
    req.raw.on('error', cleanup);
  }
}
