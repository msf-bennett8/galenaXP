import { Module } from '@nestjs/common';
import { SessionsService } from './sessions.service';
import { SessionsController } from './sessions.controller';
import { IamModule } from '../iam/iam.module';
import { EventsModule } from '../../shared/events/events.module';

@Module({
  imports: [IamModule, EventsModule],
  controllers: [SessionsController],
  providers: [SessionsService],
  exports: [SessionsService],
})
export class SessionsModule {}