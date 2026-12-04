import Dexie, { type Table } from 'dexie';

export interface LocalSession {
  id: string;
  tenantId: string;
  stationId: string;
  playerId: string | null;
  bookingId: string | null;
  startTime: string | null;
  endTime: string | null;
  paymentMethod: string;
  status: string;
  idempotencyKey: string | null;
  _syncedAt: number;
}

export interface LocalPayment {
  id: string;
  tenantId: string;
  sessionId: string;
  method: string;
  amount: number;
  mpesaReceipt: string | null;
  idempotencyKey: string;
  status: string;
  _syncedAt: number;
}

export interface LocalShiftReport {
  id: string;
  tenantId: string;
  attendantId: string;
  openingFloat: number;
  mpesaTotal: number;
  cashTotal: number;
  expenses: number;
  expectedTotal: number;
  actualTotal: number;
  variance: number;
  status: string;
  closedAt: string | null;
  _syncedAt: number;
}

export type SyncStatus = 'pending' | 'syncing' | 'synced' | 'failed';

export interface QueuedMutation {
  id: string;              // idempotency key sent to API
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;            // e.g. '/sessions/start'
  body: string;            // JSON string
  status: SyncStatus;
  createdAt: number;
  attempts: number;
  lastError: string | null;
}

export interface Draft {
  key: string;             // e.g. 'reconcile', 'offers', 'operator-note'
  data: Record<string, string>;
  updatedAt: number;
}

class GalenaXPOfflineDB extends Dexie {
  sessions!: Table<LocalSession, string>;
  payments!: Table<LocalPayment, string>;
  shiftReports!: Table<LocalShiftReport, string>;
  syncQueue!: Table<QueuedMutation, string>;
  drafts!: Table<Draft, string>;

  constructor() {
    super('galena-xp-offline');
    this.version(1).stores({
      sessions: 'id, stationId, status, startTime, idempotencyKey, _syncedAt',
      payments: 'id, sessionId, idempotencyKey, status, _syncedAt',
      shiftReports: 'id, status, closedAt, _syncedAt',
      syncQueue: 'id, status, createdAt',
      drafts: 'key, updatedAt',
    });
  }
}

export const offlineDb = new GalenaXPOfflineDB();

export async function clearAllLocalData() {
  await offlineDb.transaction('rw', offlineDb.sessions, offlineDb.payments, offlineDb.shiftReports, offlineDb.syncQueue, offlineDb.drafts, async () => {
    await offlineDb.sessions.clear();
    await offlineDb.payments.clear();
    await offlineDb.shiftReports.clear();
    await offlineDb.syncQueue.clear();
    await offlineDb.drafts.clear();
  });
}