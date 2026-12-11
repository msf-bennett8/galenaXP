import { Body, Controller, Get, MessageEvent, Param, Post, Query, Sse, UseGuards } from '@nestjs/common';
import { Observable, interval, switchMap } from 'rxjs';
import { z } from 'zod';
import { MessagingService } from './messaging.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import type { AuthUser } from '../iam/roles';

const createThreadSchema = z.object({
  type: z.enum(['private', 'group-public']),
  participantIds: z.array(z.string().uuid()).min(1),
});

const sendSchema = z.object({
  senderId: z.string().uuid().optional(),
  plaintext: z.string().min(1).max(4000),
});

@Controller('messaging')
@UseGuards(AdminJwtGuard, RolesGuard)
export class MessagingController {
  constructor(private readonly messaging: MessagingService) {}

  @Post('threads')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  createThread(@Body() body: unknown, @CurrentUser() actor: AuthUser) {
    const parsed = createThreadSchema.parse(body);
    return this.messaging.createThread(actor, parsed);
  }

  @Get('threads/:playerId')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  listThreads(@Param('playerId') playerId: string, @CurrentUser() actor: AuthUser) {
    return this.messaging.listThreads(actor, playerId);
  }

  @Post('threads/:id/messages')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  send(@Param('id') id: string, @Body() body: unknown, @CurrentUser() actor: AuthUser) {
    const parsed = sendSchema.parse(body);
    return this.messaging.sendMessage(actor, {
      threadId: id,
      senderId: parsed.senderId,
      plaintext: parsed.plaintext,
    });
  }

  @Get('threads/:id/messages')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  list(
    @Param('id') id: string,
    @Query('playerId') playerId: string,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.messaging.listMessages(actor, { threadId: id, playerId });
  }

  @Sse('threads/:id/stream')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  stream(
    @Param('id') id: string,
    @Query('playerId') playerId: string,
    @CurrentUser() actor: AuthUser,
  ): Observable<MessageEvent> {
    return interval(5000).pipe(
      switchMap(async () => {
        const messages = await this.messaging.listMessages(actor, {
          threadId: id,
          playerId,
          limit: 100,
        });
        return { data: { messages } } as MessageEvent;
      }),
    );
  }
}
