/**
 * useDraft persists form state to Dexie (IndexedDB). We stub the db module
 * so the test focuses on the React state contract — debounce, merge, clear —
 * without pulling in fake-indexeddb.
 */
jest.mock('../offline/db', () => {
  const store = new Map<string, { key: string; data: Record<string, string>; updatedAt: number }>();
  return {
    offlineDb: {
      drafts: {
        get: jest.fn(async (key: string) => store.get(key)),
        put: jest.fn(async (row: { key: string; data: Record<string, string>; updatedAt: number }) => {
          store.set(row.key, row);
        }),
        delete: jest.fn(async (key: string) => {
          store.delete(key);
        }),
      },
    },
  };
});

import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { useDraft } from './useDraft';

// @ts-expect-error: intentional test flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

interface HarnessProps {
  draftKey: string;
  initial: Record<string, string>;
  onReady?: (api: ReturnType<typeof useDraft>) => void;
}

function Harness({ draftKey, initial, onReady }: HarnessProps) {
  const api = useDraft(draftKey, initial);
  if (onReady) onReady(api);
  return null;
}

describe('useDraft', () => {
  let root: ReturnType<typeof createRoot> | null = null;
  let host: HTMLDivElement;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    document.body.innerHTML = '';
  });

  it('marks loaded after async draft fetch', async () => {
    let latest: ReturnType<typeof useDraft> | null = null;
    root = createRoot(host);
    await act(async () => {
      root!.render(
        createElement(Harness, {
          draftKey: 'test-a',
          initial: { text: '' },
          onReady: (api) => {
            latest = api;
          },
        }),
      );
    });
    expect(latest!.loaded).toBe(true);
    expect(latest!.state.text).toBe('');
  });

  it('update merges fields', async () => {
    let latest: ReturnType<typeof useDraft> | null = null;
    root = createRoot(host);
    await act(async () => {
      root!.render(
        createElement(Harness, {
          draftKey: 'test-b',
          initial: { a: '', b: '' },
          onReady: (api) => {
            latest = api;
          },
        }),
      );
    });
    await act(async () => {
      latest!.update({ a: 'x' });
    });
    expect(latest!.state.a).toBe('x');
    expect(latest!.state.b).toBe('');
  });

  it('clear resets to initial', async () => {
    let latest: ReturnType<typeof useDraft> | null = null;
    root = createRoot(host);
    await act(async () => {
      root!.render(
        createElement(Harness, {
          draftKey: 'test-c',
          initial: { x: 'init' },
          onReady: (api) => {
            latest = api;
          },
        }),
      );
    });
    await act(async () => {
      latest!.update({ x: 'changed' });
    });
    await act(async () => {
      await latest!.clear();
    });
    expect(latest!.state.x).toBe('init');
  });
});
