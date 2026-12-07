import { Module } from '@nestjs/common';
import { PlayersModule } from '../players/players.module';
import { ClerkWebhookController } from './clerk.controller';
import { ClerkWebhookService } from './clerk.service';

@Module({
  imports: [PlayersModule],
  controllers: [ClerkWebhookController],
  providers: [ClerkWebhookService],
  exports: [ClerkWebhookService],
})
export class WebhooksModule {}
