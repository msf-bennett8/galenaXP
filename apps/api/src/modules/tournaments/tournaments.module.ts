import { Module } from '@nestjs/common';
import { TournamentsService } from './tournaments.service';
import { TournamentsController } from './tournaments.controller';
import { TournamentRequestsController } from './tournament-requests.controller';
import { IamModule } from '../iam/iam.module';

@Module({
  imports: [IamModule],
  controllers: [TournamentsController, TournamentRequestsController],
  providers: [TournamentsService],
  exports: [TournamentsService],
})
export class TournamentsModule {}