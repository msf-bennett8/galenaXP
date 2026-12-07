/**
 * mutate() touches Dexie. Rather than pull fake-indexeddb into the dependency
 * graph, we stub the module. This is legitimate because the mutate() contract
 * we're testing is the HTTP/queue transition logic, not Dexie itself.
 */
jest.mock('./db', () => {
  const queue = new Map<string, unknown>();
  return {
    offlineDb: {
      syncQueue: {
        add: jest.fn(async (entry: { id: string }) => {
          queue.set(entry.id, entry);
          return entry.id;
        }),
        delete: jest.fn(async (id: string) => {
          queue.delete(id);
        }),
        update: jest.fn(async () => undefined),
        where: jest.fn(() => ({
          equals: jest.fn(() => ({
            toArray: jest.fn(async () => Array.from(queue.values())),
            count: jest.fn(async () => queue.size),
          })),
        })),
      },
    },
  };
});

import { mutate } from './mutate';

describe('mutate', () => {
  beforeEach(() => {
    (global.fetch as jest.Mock).mockReset();
  });

  it('returns ok:true on 200', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ id: 'x' }),
    });
    const result = await mutate('/x', 'POST', { a: 1 });
    expect(result).toEqual({ ok: true, data: { id: 'x' } });
  });

  it('returns ok:false with error on 4xx (no retry)', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 422,
      text: async () => 'invalid',
    });
    const result = await mutate('/x', 'POST', { a: 1 });
    expect(result.ok).toBe(false);
    if (!result.ok && 'error' in result) {
      expect(result.error).toContain('422');
    }
  });

  it('returns queued on 5xx', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 503,
      text: async () => 'down',
    });
    const result = await mutate('/x', 'POST', { a: 1 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect('queued' in result).toBe(true);
  });

  it('returns queued on network error', async () => {
    (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('offline'));
    const result = await mutate('/x', 'POST', { a: 1 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect('queued' in result).toBe(true);
  });

  it('injects idempotencyKey if absent', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({}),
    });
    await mutate('/x', 'POST', { a: 1 });
    const call = (global.fetch as jest.Mock).mock.calls[0];
    const body = JSON.parse(call[1].body);
    expect(body.idempotencyKey).toBeTruthy();
  });

  it('preserves caller-supplied idempotencyKey', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({}),
    });
    await mutate('/x', 'POST', { a: 1, idempotencyKey: 'caller-key' });
    const call = (global.fetch as jest.Mock).mock.calls[0];
    const body = JSON.parse(call[1].body);
    expect(body.idempotencyKey).toBe('caller-key');
  });
});
