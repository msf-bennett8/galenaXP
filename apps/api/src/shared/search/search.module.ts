import { Global, Module } from '@nestjs/common';
import { SearchService } from './search.service';
import { SearchIndexSubscriber } from './subscribers/search-index.subscriber';
import { EventsModule } from '../events/events.module';

@Global()
@Module({
  imports: [EventsModule],
  providers: [SearchService, SearchIndexSubscriber],
  exports: [SearchService],
})
export class SearchModule {}