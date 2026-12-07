import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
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
import { MessagingModule } from './modules/messaging/messaging.module';
import { NotesModule } from './modules/notes/notes.module';
import { HandoffModule } from './modules/handoff/handoff.module';
import { OffersModule } from './modules/offers/offers.module';
import { StatusModule } from './modules/status/status.module';
import { HelpdeskModule } from './modules/helpdesk/helpdesk.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { EventsModule } from './shared/events/events.module';
import { SearchModule } from './shared/search/search.module';
import { GlobalHttpExceptionFilter } from './shared/filters/http-exception.filter';
import { PiiRedactionInterceptor } from './shared/interceptors/pii-redaction.interceptor';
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
    MessagingModule,
    NotesModule,
    HandoffModule,
    OffersModule,
    StatusModule,
    HelpdeskModule,
    WebhooksModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: GlobalHttpExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: PiiRedactionInterceptor },
    { provide: APP_GUARD, useClass: LoginThrottleGuard },
  ],
})
export class AppModule {}