import { Module } from '@nestjs/common';
import { IamModule } from '../iam/iam.module';
import { LeaguesController } from './leagues.controller';
import { FixturesController } from './fixtures.controller';
import { LeaguesService } from './leagues.service';

@Module({
  imports: [IamModule],
  controllers: [LeaguesController, FixturesController],
  providers: [LeaguesService],
  exports: [LeaguesService],
})
export class LeaguesModule {}
