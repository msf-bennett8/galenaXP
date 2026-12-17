import {
  Controller,
  Headers,
  HttpCode,
  Logger,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeController } from '@nestjs/swagger';
import { Webhook } from 'svix';
import type { FastifyRequest } from 'fastify';
import { ClerkWebhookService, type ClerkUserEvent } from './clerk.service';

@ApiExcludeController()
@Controller('webhooks')
export class ClerkWebhookController {
  private readonly logger = new Logger(ClerkWebhookController.name);

  constructor(
    private readonly config: ConfigService,
    private readonly clerk: ClerkWebhookService,
  ) {}

  @Post('clerk')
  @HttpCode(200)
  async handleClerk(
    @Headers('svix-id') svixId: string | undefined,
    @Headers('svix-timestamp') svixTimestamp: string | undefined,
    @Headers('svix-signature') svixSignature: string | undefined,
    @Req() req: RawBodyRequest<FastifyRequest>,
  ): Promise<{ ok: boolean; action?: string }> {
    if (!svixId || !svixTimestamp || !svixSignature) {
      throw new UnauthorizedException('Missing Svix headers');
    }

    const secret = this.config.get<string>('CLERK_WEBHOOK_SECRET');
    if (!secret) {
      this.logger.error('CLERK_WEBHOOK_SECRET not set — rejecting webhook');
      throw new UnauthorizedException('Webhook secret not configured');
    }

    const rawBody = req.rawBody?.toString('utf8');
    if (!rawBody) {
      this.logger.error('Raw body unavailable, cannot verify webhook signature');
      throw new UnauthorizedException('Unable to verify webhook');
    }

    let event: ClerkUserEvent;
    try {
      const wh = new Webhook(secret);
      event = wh.verify(rawBody, {
        'svix-id': svixId,
        'svix-timestamp': svixTimestamp,
        'svix-signature': svixSignature,
      }) as ClerkUserEvent;
    } catch (err) {
      this.logger.warn(`Clerk webhook signature verification failed: ${String(err)}`);
      throw new UnauthorizedException('Invalid webhook signature');
    }

    this.logger.log(`Clerk webhook: ${event.type} id=${event.data?.id}`);
    const result = await this.clerk.handle(event);
    return { ok: true, action: result.action };
  }
}
