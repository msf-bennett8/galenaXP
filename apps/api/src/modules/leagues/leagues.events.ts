import type { DomainEvent, EventBusPort } from '../../shared/ports/event-bus.port';

const TENANT_ID = 'galena-xp-pilot';

export type LeagueEventType =
  | 'league.created'
  | 'league.updated'
  | 'fixture.generated'
  | 'fixture.updated'
  | 'fixture.result.recorded';

function now(): Date {
  return new Date();
}

export const leagueEvents = {
  created(bus: EventBusPort, payload: { leagueId: string; name: string }): Promise<void> {
    return bus.publish({ type: 'league.created', tenantId: TENANT_ID, payload, occurredAt: now() });
  },
  updated(bus: EventBusPort, payload: { leagueId: string }): Promise<void> {
    return bus.publish({ type: 'league.updated', tenantId: TENANT_ID, payload, occurredAt: now() });
  },
  fixtureGenerated(
    bus: EventBusPort,
    payload: { leagueId: string; created: number; cancelled: number; kept: number },
  ): Promise<void> {
    return bus.publish({ type: 'fixture.generated', tenantId: TENANT_ID, payload, occurredAt: now() });
  },
  fixtureUpdated(
    bus: EventBusPort,
    payload: { fixtureId: string; leagueId: string; status: string },
  ): Promise<void> {
    return bus.publish({ type: 'fixture.updated', tenantId: TENANT_ID, payload, occurredAt: now() });
  },
  fixtureResultRecorded(
    bus: EventBusPort,
    payload: { fixtureId: string; leagueId: string; homeTeamId: string; awayTeamId: string; homeScore: number; awayScore: number },
  ): Promise<void> {
    return bus.publish({ type: 'fixture.result.recorded', tenantId: TENANT_ID, payload, occurredAt: now() });
  },
};

export type LeagueDomainEvent<T> = DomainEvent<T>;
