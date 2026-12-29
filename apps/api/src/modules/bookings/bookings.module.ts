import { Module } from '@nestjs/common';
import { BookingsService } from './bookings.service';
import { BookingsController } from './bookings.controller';
import { BookingsCronController } from './bookings.cron.controller';
import { IamModule } from '../iam/iam.module';

@Module({
  imports: [IamModule],
  controllers: [BookingsController, BookingsCronController],
  providers: [BookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}
