import { Global, Module } from '@nestjs/common';
import { InMemoryEventBus } from './event-bus';

@Global()
@Module({
  providers: [{ provide: 'EventBusPort', useClass: InMemoryEventBus }],
  exports: ['EventBusPort'],
})
export class EventsModule {}