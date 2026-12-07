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
  id: string;
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  body: string;
  status: SyncStatus;
  createdAt: number;
  attempts: number;
  lastError: string | null;
}

export interface Draft {
  key: string;
  data: Record<string, string>;
  updatedAt: number;
}

export interface LocalMessage {
  id: string;
  threadId: string;
  senderId: string;
  content: string;
  createdAt: string;
  _syncedAt: number;
}

export interface LocalTicket {
  id: string;
  reporterId: string;
  category: string;
  subject: string;
  body: string;
  status: string;
  createdAt: string;
  _syncedAt: number;
}

class GalenaXPOfflineDB extends Dexie {
  sessions!: Table<LocalSession, string>;
  payments!: Table<LocalPayment, string>;
  shiftReports!: Table<LocalShiftReport, string>;
  syncQueue!: Table<QueuedMutation, string>;
  drafts!: Table<Draft, string>;
  messages!: Table<LocalMessage, string>;
  tickets!: Table<LocalTicket, string>;

  constructor() {
    super('galena-xp-offline');
    this.version(1).stores({
      sessions: 'id, stationId, status, startTime, idempotencyKey, _syncedAt',
      payments: 'id, sessionId, idempotencyKey, status, _syncedAt',
      shiftReports: 'id, status, closedAt, _syncedAt',
      syncQueue: 'id, status, createdAt',
      drafts: 'key, updatedAt',
    });
    this.version(2).stores({
      messages: 'id, threadId, createdAt, _syncedAt',
      tickets: 'id, reporterId, status, createdAt, _syncedAt',
    });
  }
}

export const offlineDb = new GalenaXPOfflineDB();

export async function clearAllLocalData() {
  await offlineDb.transaction('rw', 
    offlineDb.sessions, offlineDb.payments, offlineDb.shiftReports, 
    offlineDb.syncQueue, offlineDb.drafts, 
    async () => {
      await offlineDb.sessions.clear();
      await offlineDb.payments.clear();
      await offlineDb.shiftReports.clear();
      await offlineDb.syncQueue.clear();
      await offlineDb.drafts.clear();
    }
  );
  await offlineDb.transaction('rw', offlineDb.messages, offlineDb.tickets, async () => {
    await offlineDb.messages.clear();
    await offlineDb.tickets.clear();
  });
}
