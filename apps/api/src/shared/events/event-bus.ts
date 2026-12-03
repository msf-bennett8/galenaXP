import { Injectable, Logger } from '@nestjs/common';
import type { DomainEvent, EventBusPort, EventHandler } from '../ports/event-bus.port';

type Listener = (event: DomainEvent<unknown>) => Promise<void>;

@Injectable()
export class InMemoryEventBus implements EventBusPort {
  private readonly logger = new Logger(InMemoryEventBus.name);
  private readonly listeners = new Map<string, Listener[]>();

  async publish<T>(event: DomainEvent<T>): Promise<void> {
    const handlers = this.listeners.get(event.type) ?? [];
    this.logger.debug(`Publishing ${event.type} (tenant=${event.tenantId}, handlers=${handlers.length})`);
    await Promise.allSettled(handlers.map((h) => h(event as DomainEvent<unknown>)));
  }

  subscribe<T>(eventType: string, handler: EventHandler<T>): void {
    const list = this.listeners.get(eventType) ?? [];
    list.push(handler as Listener);
    this.listeners.set(eventType, list);
  }
}