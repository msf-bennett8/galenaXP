import { Module } from '@nestjs/common';
import { IamModule } from '../iam/iam.module';
import { HubMessagesController } from './hub-messages.controller';
import { HubMessagesService } from './hub-messages.service';
import { HubMessagesEvents } from './hub-messages.events';

@Module({
  imports: [IamModule],
  controllers: [HubMessagesController],
  providers: [HubMessagesService, HubMessagesEvents],
  exports: [HubMessagesService, HubMessagesEvents],
})
export class HubMessagesModule {}
