import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { join } from 'node:path';
import { validateEnv } from './config/env.schema';
import { appConfig } from './config/app.config';
import { databaseConfig } from './config/database.config';
import { redisConfig } from './config/redis.config';
import { mpesaConfig } from './config/mpesa.config';
import { HealthModule } from './modules/health/health.module';
import { IamModule } from './modules/iam/iam.module';
import { PlayersModule } from './modules/players/players.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { SessionsModule } from './modules/sessions/sessions.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { ReconciliationModule } from './modules/reconciliation/reconciliation.module';
import { TournamentsModule } from './modules/tournaments/tournaments.module';
import { MatchesModule } from './modules/matches/matches.module';
import { MessagingModule } from './modules/messaging/messaging.module';
import { NotesModule } from './modules/notes/notes.module';
import { HubNotesModule } from './modules/hub-notes/hub-notes.module';
import { HubMessagesModule } from './modules/hub-messages/hub-messages.module';
import { HandoffModule } from './modules/handoff/handoff.module';
import { OffersModule } from './modules/offers/offers.module';
import { StatusModule } from './modules/status/status.module';
import { HelpdeskModule } from './modules/helpdesk/helpdesk.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { TeamsModule } from './modules/teams/teams.module';
import { LeaguesModule } from './modules/leagues/leagues.module';
import { ChecklistsModule } from './modules/checklists/checklists.module';
import { LoungeModule } from './modules/lounge/lounge.module';
import { ContactModule } from './modules/contact/contact.module';
import { IdeasModule } from './modules/ideas/ideas.module';
import { JobsModule } from './modules/jobs/jobs.module';
import { ErrorsModule } from './modules/errors/errors.module';
import { EventsModule } from './shared/events/events.module';
import { SearchModule } from './shared/search/search.module';
import { GlobalHttpExceptionFilter } from './shared/filters/http-exception.filter';
import { LoginThrottleGuard } from './shared/guards/login-throttle.guard';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [join(process.cwd(), '.env'), join(__dirname, '..', '..', '.env')],
      validate: validateEnv,
      load: [appConfig, databaseConfig, redisConfig, mpesaConfig],
      cache: true,
    }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 200 }]),
    EventsModule,
    SearchModule,
    HealthModule,
    IamModule,
    PlayersModule,
    BookingsModule,
    SessionsModule,
    PaymentsModule,
    ReconciliationModule,
    TournamentsModule,
    MatchesModule,
    MessagingModule,
    NotesModule,
    HubNotesModule,
    HubMessagesModule,
    HandoffModule,
    OffersModule,
    StatusModule,
    HelpdeskModule,
    WebhooksModule,
    TeamsModule,
    LeaguesModule,
    ChecklistsModule,
    LoungeModule,
    ContactModule,
    IdeasModule,
    JobsModule,
    ErrorsModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: GlobalHttpExceptionFilter },
    { provide: APP_GUARD, useClass: LoginThrottleGuard },
  ],
})
export class AppModule {}
