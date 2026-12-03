import { Module } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';
import { MpesaAdapter } from '../../shared/adapters/mpesa.adapter';
import { IamModule } from '../iam/iam.module';

@Module({
  imports: [IamModule],
  controllers: [PaymentsController],
  providers: [PaymentsService, MpesaAdapter],
  exports: [PaymentsService],
})
export class PaymentsModule {}