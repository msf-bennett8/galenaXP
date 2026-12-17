import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import type { EventBusPort, DomainEvent } from '../../ports/event-bus.port';
import { SearchService, INDEXES } from '../search.service';

@Injectable()
export class SearchIndexSubscriber implements OnModuleInit {
  constructor(
    @Inject('EventBusPort') private readonly bus: EventBusPort,
    private readonly search: SearchService,
  ) {}

  onModuleInit() {
    this.bus.subscribe<{ sessionId: string; stationId: string; startTime: string }>(
      'session.started',
      (event) => this.indexSession(event),
    );
    this.bus.subscribe<{ sessionId: string; stationId: string; endTime: string }>(
      'session.ended',
      (event) => this.indexSession(event),
    );
  }

  private async indexSession(event: DomainEvent<{ sessionId: string; stationId: string }>) {
    await this.search.indexDocument(INDEXES.sessions, {
      id: event.payload.sessionId,
      stationId: event.payload.stationId,
      tenantId: event.tenantId,
      occurredAt: event.occurredAt.toISOString(),
      type: event.type,
    });
  }
}