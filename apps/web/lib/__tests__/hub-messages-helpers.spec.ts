import {
  getAllFlags,
  readAllFlags,
  writeFlag,
  FLAG_KEYS,
} from '@/lib/hub-messages/local-state';

describe('hub-messages local-state helpers', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('FLAG_KEYS are XP-prefixed', () => {
    expect(FLAG_KEYS.pinned.startsWith('galena-xp.hub-messages.')).toBe(true);
    expect(FLAG_KEYS.muted.startsWith('galena-xp.hub-messages.')).toBe(true);
    expect(FLAG_KEYS.archived.startsWith('galena-xp.hub-messages.')).toBe(true);
    expect(FLAG_KEYS.deleted.startsWith('galena-xp.hub-messages.')).toBe(true);
  });

  it('writeFlag + readAllFlags round-trip', () => {
    const cid = 'conv-1';
    writeFlag(cid, 'pinned', true);
    writeFlag(cid, 'muted', true);
    const flags = readAllFlags(cid);
    expect(flags).toEqual({ pinned: true, muted: true, archived: false, deleted: false });
  });

  it('writeFlag false removes the key', () => {
    const cid = 'conv-2';
    writeFlag(cid, 'archived', true);
    expect(localStorage.getItem(`${FLAG_KEYS.archived}.${cid}`)).toBe('1');
    writeFlag(cid, 'archived', false);
    expect(localStorage.getItem(`${FLAG_KEYS.archived}.${cid}`)).toBeNull();
  });

  it('getAllFlags returns flags for multiple ids', () => {
    writeFlag('a', 'pinned', true);
    writeFlag('b', 'deleted', true);
    const all = getAllFlags(['a', 'b', 'c']);
    expect(all.a.pinned).toBe(true);
    expect(all.b.deleted).toBe(true);
    expect(all.c).toEqual({ pinned: false, muted: false, archived: false, deleted: false });
  });
});
