import { offlineDb, type QueuedMutation } from './db';

/**
 * Send a mutation through the outbox.
 * The mutation is written to IndexedDB first, then attempted.
 * If offline or the request fails, it stays queued and BackgroundSync replays it.
 */
export async function mutate<T = unknown>(
  path: string,
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  body: Record<string, unknown>,
): Promise<{ ok: true; data: T } | { ok: false; queued: true; id: string } | { ok: false; error: string }> {
  const id = crypto.randomUUID();
  const payload = { ...body, idempotencyKey: body.idempotencyKey ?? id };
  const serialized = JSON.stringify(payload);

  const entry: QueuedMutation = {
    id,
    method,
    path,
    body: serialized,
    status: 'pending',
    createdAt: Date.now(),
    attempts: 0,
    lastError: null,
  };

  await offlineDb.syncQueue.add(entry);

  try {
    const res = await fetch(`/api/proxy${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: serialized,
    });

    if (res.ok) {
      const data = (await res.json()) as T;
      await offlineDb.syncQueue.delete(id);
      return { ok: true, data };
    }

    // 4xx errors mean the request is invalid — do not retry
    if (res.status >= 400 && res.status < 500) {
      const text = await res.text();
      await offlineDb.syncQueue.delete(id);
      return { ok: false, error: `HTTP ${res.status}: ${text.slice(0, 200)}` };
    }

    // 5xx — leave queued for retry
    await offlineDb.syncQueue.update(id, { lastError: `HTTP ${res.status}` });
    return { ok: false, queued: true, id };
  } catch {
    // Network failure — leave queued
    return { ok: false, queued: true, id };
  }
}

/**
 * Drain the queue. Called on reconnect and periodically while online.
 * Each queued entry carries an idempotencyKey, so retrying an already-applied
 * mutation returns the original result instead of creating a duplicate.
 */
export async function drainQueue(): Promise<{ drained: number; failed: number }> {
  const pending = await offlineDb.syncQueue.where('status').equals('pending').toArray();
  let drained = 0;
  let failed = 0;

  for (const entry of pending) {
    await offlineDb.syncQueue.update(entry.id, { status: 'syncing' });
    try {
      const res = await fetch(`/api/proxy${entry.path}`, {
        method: entry.method,
        headers: { 'Content-Type': 'application/json' },
        body: entry.body,
      });

      if (res.ok || (res.status >= 400 && res.status < 500)) {
        await offlineDb.syncQueue.delete(entry.id);
        drained += 1;
      } else {
        await offlineDb.syncQueue.update(entry.id, {
          status: 'pending',
          attempts: entry.attempts + 1,
          lastError: `HTTP ${res.status}`,
        });
        failed += 1;
      }
    } catch {
      await offlineDb.syncQueue.update(entry.id, {
        status: 'pending',
        attempts: entry.attempts + 1,
        lastError: 'network',
      });
      failed += 1;
    }
  }

  return { drained, failed };
}

export async function pendingCount(): Promise<number> {
  return offlineDb.syncQueue.where('status').equals('pending').count();
}