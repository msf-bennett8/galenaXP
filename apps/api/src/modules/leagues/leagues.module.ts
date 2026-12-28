import { Module } from '@nestjs/common';
import { IamModule } from '../iam/iam.module';
import { LeaguesController } from './leagues.controller';
import { FixturesController } from './fixtures.controller';
import { TeamsMatchesController } from './teams-matches.controller';
import { LeagueRequestsController } from './league-requests.controller';
import { LeaguesService } from './leagues.service';

@Module({
  imports: [IamModule],
  controllers: [LeaguesController, FixturesController, TeamsMatchesController, LeagueRequestsController],
  providers: [LeaguesService],
  exports: [LeaguesService],
})
export class LeaguesModule {}
