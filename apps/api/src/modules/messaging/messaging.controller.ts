import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { MessagingService } from './messaging.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard } from '../iam/roles.guard';

const createThreadSchema = z.object({
  type: z.enum(['private', 'group-public']),
  participantIds: z.array(z.string().uuid()).min(1),
});

const sendSchema = z.object({ senderId: z.string().uuid(), plaintext: z.string().min(1).max(4000) });

@Controller('messaging')
@UseGuards(AdminJwtGuard, RolesGuard)
export class MessagingController {
  constructor(private readonly messaging: MessagingService) {}

  @Post('threads')
  createThread(@Body() body: unknown) {
    const parsed = createThreadSchema.parse(body);
    return this.messaging.createThread(parsed);
  }

  @Get('threads/:playerId')
  listThreads(@Param('playerId') playerId: string) {
    return this.messaging.listThreads(playerId);
  }

  @Post('threads/:id/messages')
  send(@Param('id') id: string, @Body() body: unknown) {
    const parsed = sendSchema.parse(body);
    return this.messaging.sendMessage({ threadId: id, senderId: parsed.senderId, plaintext: parsed.plaintext });
  }

  @Get('threads/:id/messages')
  list(@Param('id') id: string, @Query('playerId') playerId: string) {
    return this.messaging.listMessages({ threadId: id, playerId });
  }
}