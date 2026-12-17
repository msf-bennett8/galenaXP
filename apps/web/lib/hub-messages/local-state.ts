/**
 * local-state — localStorage helpers for per-device conversation flags.
 * Ported 1:1 from Hub; XP-prefixed keys.
 */
export type ConversationFlags = {
  pinned: boolean;
  muted: boolean;
  archived: boolean;
  deleted: boolean;
};

export const FLAG_KEYS = {
  pinned: 'galena-xp.hub-messages.pinned',
  muted: 'galena-xp.hub-messages.muted',
  archived: 'galena-xp.hub-messages.archived',
  deleted: 'galena-xp.hub-messages.deleted',
} as const;

export function readFlag(cid: string, key: keyof typeof FLAG_KEYS): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(`${FLAG_KEYS[key]}.${cid}`) === '1';
}

export function readAllFlags(cid: string): ConversationFlags {
  return {
    pinned: readFlag(cid, 'pinned'),
    muted: readFlag(cid, 'muted'),
    archived: readFlag(cid, 'archived'),
    deleted: readFlag(cid, 'deleted'),
  };
}

export function writeFlag(cid: string, key: keyof typeof FLAG_KEYS, value: boolean): void {
  if (typeof window === 'undefined') return;
  const k = `${FLAG_KEYS[key]}.${cid}`;
  if (value) localStorage.setItem(k, '1');
  else localStorage.removeItem(k);
}

export function getAllFlags(ids: readonly string[]): Record<string, ConversationFlags> {
  if (typeof window === 'undefined') return {};
  const out: Record<string, ConversationFlags> = {};
  for (const id of ids) out[id] = readAllFlags(id);
  return out;
}
