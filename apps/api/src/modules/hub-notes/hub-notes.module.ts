import { Module } from '@nestjs/common';
import { IamModule } from '../iam/iam.module';
import { HubNotesController } from './hub-notes.controller';
import { HubNotesService } from './hub-notes.service';

@Module({
  imports: [IamModule],
  controllers: [HubNotesController],
  providers: [HubNotesService],
  exports: [HubNotesService],
})
export class HubNotesModule {}
