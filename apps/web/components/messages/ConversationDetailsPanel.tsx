'use client';

import { useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import {
  BellOff,
  ChevronLeft,
  Flag,
  Loader2,
  LogOut,
  MessageSquare,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  User as UserIcon,
  UserX,
  X,
} from 'lucide-react';
import type { HubConversationPublic, HubConversationMemberRole } from '@galena-xp/shared';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { hubMessagesApi } from '@/lib/hub-messages/api';
import { RenameGroupModal } from './RenameGroupModal';
import { AddPeopleModal } from './AddPeopleModal';

type MemberView = {
  userId: string;
  name: string | null;
  email: string;
  role: HubConversationMemberRole;
} | null;

type ConfirmKind =
  | { type: 'remove-member'; userId: string; name: string }
  | { type: 'make-admin'; userId: string; name: string }
  | { type: 'remove-admin'; userId: string; name: string }
  | { type: 'leave' }
  | { type: 'delete-group' }
  | { type: 'delete-chat' };

const MUTED_EVENT = 'galena-xp:muted-change';

function subscribeMuted(onChange: () => void) {
  window.addEventListener(MUTED_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(MUTED_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

export function ConversationDetailsPanel({
  conversation,
  open,
  onClose,
  onOpenConversation,
  onRefresh,
}: {
  conversation: HubConversationPublic;
  open: boolean;
  onClose: () => void;
  onOpenConversation: (conversationId: string) => void;
  onRefresh: () => void;
}) {
  const { user } = useCurrentUser();
  const router = useRouter();
  const mutedKey = `galena-xp.hub-messages.muted.${conversation.id}`;
  const muted = useSyncExternalStore(
    subscribeMuted,
    () => localStorage.getItem(mutedKey) === '1',
    () => false,
  );
  const [renameOpen, setRenameOpen] = useState(false);
  const [addPeopleOpen, setAddPeopleOpen] = useState(false);
  const [openMemberMenuId, setOpenMemberMenuId] = useState<string | null>(null);
  const [viewingMember, setViewingMember] = useState<MemberView>(null);
  const [confirm, setConfirm] = useState<ConfirmKind | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const myMembership = conversation.members?.find((m) => m.userId === user?.id);
  const isOwner = myMembership?.role === 'OWNER';
  const isAdmin = myMembership?.role === 'ADMIN';
  const canManageMembers = isOwner || isAdmin;
  const canRename = isOwner || isAdmin;
  const isGroup = conversation.kind === 'GROUP';

  const [seen, setSeen] = useState({ id: conversation.id, open });
  if (seen.id !== conversation.id || seen.open !== open) {
    setSeen({ id: conversation.id, open });
    if (seen.id !== conversation.id || !open) {
      setViewingMember(null);
      setOpenMemberMenuId(null);
      setConfirm(null);
    }
  }

  function toggleMute() {
    const next = !muted;
    if (typeof window !== 'undefined') {
      if (next) localStorage.setItem(mutedKey, '1');
      else localStorage.removeItem(mutedKey);
      window.dispatchEvent(new Event(MUTED_EVENT));
    }
  }

  async function messageMember(targetUserId: string) {
    try {
      const conv = await hubMessagesApi.createConversation({ kind: 'DIRECT', memberIds: [targetUserId] });
      onRefresh();
      onOpenConversation(conv.id);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to open conversation');
    }
  }

  if (!open) return null;

  return (
    <>
      <div aria-hidden onClick={onClose} className="fixed inset-0 z-[55] bg-black/50 md:hidden" />
      <aside
        role="dialog"
        aria-label="Conversation details"
        className="fixed inset-y-0 end-0 z-[60] flex w-full flex-col border-s border-border bg-background md:static md:z-0 md:w-[340px]"
      >
        <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
          <div className="flex items-center gap-2">
            {viewingMember ? (
              <button
                type="button"
                onClick={() => setViewingMember(null)}
                aria-label="Back to group details"
                className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden />
              </button>
            ) : null}
            <h2 className="font-display text-fluid-sm font-semibold">
              {viewingMember ? 'Profile' : 'Details'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        {error ? (
          <div
            role="alert"
            aria-live="assertive"
            className="flex items-start justify-between gap-2 border-b border-destructive/40 bg-destructive/10 px-4 py-2 text-fluid-xs text-destructive"
          >
            <span className="min-w-0 break-words">{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="shrink-0 rounded-md p-0.5 hover:bg-destructive/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-3 w-3" aria-hidden />
            </button>
          </div>
        ) : null}

        <div className="min-h-0 flex-1 overflow-y-auto">
          {viewingMember ? (
            <div className="flex flex-col items-center gap-3 px-4 py-8">
              <span
                aria-hidden
                className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/15 text-xl font-semibold text-primary"
              >
                {(viewingMember.name ?? viewingMember.email)
                  .split(/[\s@._-]/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((w) => w[0]?.toUpperCase() ?? '')
                  .join('')}
              </span>
              <p className="text-fluid-base font-semibold">
                {viewingMember.name ?? viewingMember.email}
              </p>
              {viewingMember.name ? (
                <p className="text-fluid-xs text-muted-foreground">{viewingMember.email}</p>
              ) : null}
              <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <UserIcon className="h-2.5 w-2.5" aria-hidden />
                {viewingMember.role}
              </span>
              <button
                type="button"
                onClick={() => {
                  void messageMember(viewingMember.userId);
                  setViewingMember(null);
                }}
                disabled={pending}
                className="mt-2 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-fluid-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <MessageSquare className="h-4 w-4" aria-hidden />
                Message
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-col items-center gap-2 border-b border-border/60 px-4 py-6">
                <span
                  aria-hidden
                  className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/15 text-xl font-semibold text-primary"
                >
                  {(conversation.title ?? '?')
                    .split(/[\s@._-]/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase() ?? '')
                    .join('')}
                </span>
                <p className="text-fluid-base font-semibold">
                  {conversation.title ?? '(untitled)'}
                </p>
                <p className="text-fluid-xs text-muted-foreground">
                  {isGroup ? `${conversation.memberCount} members` : 'Direct message'}
                </p>
              </div>

              {isGroup ? (
                <div className="border-b border-border/60">
                  {canRename ? (
                    <button
                      type="button"
                      onClick={() => setRenameOpen(true)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-fluid-sm text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      <span>Change group name</span>
                      <Pencil className="h-4 w-4 text-muted-foreground" aria-hidden />
                    </button>
                  ) : null}
                  {canManageMembers ? (
                    <button
                      type="button"
                      onClick={() => setAddPeopleOpen(true)}
                      className="flex w-full items-center justify-between gap-3 border-t border-border/40 px-4 py-3 text-left text-fluid-sm text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      <span>Add people</span>
                      <Plus className="h-4 w-4 text-muted-foreground" aria-hidden />
                    </button>
                  ) : null}
                </div>
              ) : null}

              <div className="border-b border-border/60 px-4 py-3">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-pressed={muted}
                  className="flex w-full items-center justify-between gap-3 rounded-md px-2 py-2 text-fluid-sm text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex items-center gap-2">
                    <BellOff className="h-4 w-4 text-muted-foreground" aria-hidden />
                    Mute messages
                  </span>
                  <span
                    aria-hidden
                    className={[
                      'relative inline-flex h-5 w-9 items-center rounded-full border transition-colors',
                      muted ? 'border-primary bg-primary' : 'border-border bg-muted-foreground/40',
                    ].join(' ')}
                  >
                    <span
                      className={[
                        'inline-block h-3.5 w-3.5 rounded-full shadow transition-transform',
                        muted ? 'translate-x-4 bg-background' : 'translate-x-0.5 bg-foreground',
                      ].join(' ')}
                    />
                  </span>
                </button>
              </div>

              {isGroup && conversation.members && conversation.members.length > 0 ? (
                <div className="border-b border-border/60 px-4 py-3">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Members
                  </p>
                  <ul className="space-y-1">
                    {conversation.members.map((m) => {
                      const isMe = m.userId === user?.id;
                      return (
                        <li
                          key={m.userId}
                          className="group/member relative flex items-center gap-2 rounded-md px-2 py-1.5 text-fluid-sm text-foreground"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-semibold">
                            {(m.name ?? m.email)
                              .split(/[\s@._-]/)
                              .filter(Boolean)
                              .slice(0, 2)
                              .map((w) => w[0]?.toUpperCase() ?? '')
                              .join('')}
                          </span>
                          <span className="min-w-0 flex-1 truncate">{m.name ?? m.email}</span>
                          {m.role !== 'MEMBER' ? (
                            <span className="text-[10px] uppercase tracking-wider text-primary">
                              {m.role}
                            </span>
                          ) : null}
                          {!isMe ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMemberMenuId(openMemberMenuId === m.userId ? null : m.userId);
                              }}
                              aria-label={`Member actions for ${m.name ?? m.email}`}
                              className="rounded-full p-1 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <MoreVertical className="h-3.5 w-3.5" aria-hidden />
                            </button>
                          ) : null}
                          {openMemberMenuId === m.userId ? (
                            <>
                              <div
                                aria-hidden
                                onClick={() => setOpenMemberMenuId(null)}
                                className="fixed inset-0 z-[65]"
                              />
                              <div
                                role="menu"
                                className="absolute end-2 top-full z-[66] mt-1 w-56 rounded-lg border border-border bg-background py-1 shadow-2xl"
                              >
                                <MemberMenuItem
                                  label="Message"
                                  onClick={() => {
                                    setOpenMemberMenuId(null);
                                    void messageMember(m.userId);
                                  }}
                                />
                                <MemberMenuItem
                                  label="View profile"
                                  onClick={() => {
                                    setOpenMemberMenuId(null);
                                    setViewingMember({
                                      userId: m.userId,
                                      name: m.name,
                                      email: m.email,
                                      role: m.role,
                                    });
                                  }}
                                />
                                {canManageMembers ? (
                                  <>
                                    <div className="my-1 h-px bg-border/60" role="separator" />
                                    {isOwner && m.role !== 'ADMIN' ? (
                                      <MemberMenuItem
                                        label="Make admin"
                                        onClick={() => {
                                          setOpenMemberMenuId(null);
                                          setConfirm({
                                            type: 'make-admin',
                                            userId: m.userId,
                                            name: m.name ?? m.email,
                                          });
                                        }}
                                      />
                                    ) : null}
                                    {isOwner && m.role === 'ADMIN' ? (
                                      <MemberMenuItem
                                        label="Remove admin"
                                        onClick={() => {
                                          setOpenMemberMenuId(null);
                                          setConfirm({
                                            type: 'remove-admin',
                                            userId: m.userId,
                                            name: m.name ?? m.email,
                                          });
                                        }}
                                      />
                                    ) : null}
                                    <MemberMenuItem
                                      label="Remove from group"
                                      danger
                                      onClick={() => {
                                        setOpenMemberMenuId(null);
                                        setConfirm({
                                          type: 'remove-member',
                                          userId: m.userId,
                                          name: m.name ?? m.email,
                                        });
                                      }}
                                    />
                                  </>
                                ) : null}
                              </div>
                            </>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}

              <div className="border-b border-border/60 px-4 py-3">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Nicknames
                </p>
                <p className="px-2 text-fluid-xs text-muted-foreground/70">
                  Nicknames — coming in a later phase
                </p>
              </div>

              {!isGroup ? (
                <div className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() =>
                      router.push(`/helpdesk?topic=block&conversation=${encodeURIComponent(conversation.id)}`)
                    }
                    className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-fluid-sm text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <UserX className="h-4 w-4 text-muted-foreground" aria-hidden />
                    Block
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      router.push(`/helpdesk?topic=report&conversation=${encodeURIComponent(conversation.id)}`)
                    }
                    className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-fluid-sm text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Flag className="h-4 w-4 text-muted-foreground" aria-hidden />
                    Report
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirm({ type: 'delete-chat' })}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-fluid-sm font-medium text-destructive hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                    Delete chat
                  </button>
                </div>
              ) : null}

              {isGroup ? (
                <div className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setConfirm({ type: 'leave' })}
                    className="flex w-full items-center gap-2 rounded-md border border-destructive/20 bg-transparent px-3 py-2 text-left text-fluid-sm font-medium text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <LogOut className="h-4 w-4" aria-hidden />
                    Leave group
                  </button>
                  {isOwner ? (
                    <button
                      type="button"
                      onClick={() => setConfirm({ type: 'delete-group' })}
                      className="mt-3 flex w-full items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-left text-fluid-sm font-semibold text-destructive transition-colors hover:bg-destructive/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                      Delete group for everyone
                    </button>
                  ) : null}
                </div>
              ) : null}
            </>
          )}
        </div>
      </aside>

      {renameOpen ? (
        <RenameGroupModal
          open={renameOpen}
          conversation={conversation}
          onClose={() => setRenameOpen(false)}
          onUpdated={onRefresh}
        />
      ) : null}
      {addPeopleOpen ? (
        <AddPeopleModal
          open={addPeopleOpen}
          conversation={conversation}
          onClose={() => setAddPeopleOpen(false)}
          onUpdated={onRefresh}
        />
      ) : null}

      {confirm ? (
        <ConfirmModal
          confirm={confirm}
          conversation={conversation}
          isPending={pending}
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            setPending(true);
            setError(null);
            try {
              switch (confirm.type) {
                case 'remove-member':
                  await hubMessagesApi.removeMember(conversation.id, confirm.userId);
                  break;
                case 'make-admin':
                  await hubMessagesApi.setMemberRole(conversation.id, confirm.userId, 'ADMIN');
                  break;
                case 'remove-admin':
                  await hubMessagesApi.setMemberRole(conversation.id, confirm.userId, 'MEMBER');
                  break;
                case 'leave':
                  await hubMessagesApi.leaveConversation(conversation.id);
                  onClose();
                  break;
                case 'delete-group':
                  await hubMessagesApi.deleteConversation(conversation.id);
                  onClose();
                  break;
                case 'delete-chat':
                  if (typeof window !== 'undefined') {
                    localStorage.setItem(`galena-xp.hub-messages.deleted.${conversation.id}`, '1');
                  }
                  onClose();
                  break;
              }
              onRefresh();
              setConfirm(null);
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Action failed');
            } finally {
              setPending(false);
            }
          }}
        />
      ) : null}
    </>
  );
}

function ConfirmModal({
  confirm,
  conversation,
  isPending,
  onCancel,
  onConfirm,
}: {
  confirm: ConfirmKind;
  conversation: HubConversationPublic;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const groupTitle = conversation.title ?? 'this group';
  const [typed, setTyped] = useState('');
  const requiresTyping = confirm.type === 'leave' || confirm.type === 'delete-group';
  const typingOk = !requiresTyping || typed.trim() === groupTitle.trim();
  const { title, body, confirmLabel, danger } = renderCopy(confirm);

  return (
    <>
      <div
        aria-hidden
        onClick={() => !isPending && onCancel()}
        className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-x-4 top-1/2 z-[71] mx-auto max-w-md -translate-y-1/2 rounded-xl border border-border bg-background p-5 shadow-2xl"
      >
        <div className="mb-2 flex items-start justify-between gap-3">
          <h2
            className={[
              'font-display text-fluid-lg font-semibold',
              danger ? 'text-destructive' : 'text-foreground',
            ].join(' ')}
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={isPending}
            aria-label="Close"
            className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <p className="text-fluid-sm leading-relaxed text-muted-foreground">{body}</p>

        {requiresTyping ? (
          <div className="mt-3">
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Type &ldquo;{groupTitle}&rdquo; to confirm
            </label>
            <input
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoFocus
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-fluid-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        ) : null}

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isPending}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-fluid-sm text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isPending || !typingOk}
            onClick={onConfirm}
            className={[
              'inline-flex items-center gap-1.5 rounded-md px-4 py-1.5 text-fluid-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              danger ? 'bg-destructive' : 'bg-primary',
            ].join(' ')}
          >
            {isPending ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> : null}
            {confirmLabel}
          </button>
        </div>
      </div>
    </>
  );
}

function renderCopy(c: ConfirmKind): {
  title: string;
  body: string;
  confirmLabel: string;
  danger: boolean;
} {
  switch (c.type) {
    case 'remove-member':
      return {
        title: `Remove ${c.name}?`,
        body: `${c.name} will be removed from this group. They can be re-added later.`,
        confirmLabel: 'Remove',
        danger: true,
      };
    case 'make-admin':
      return {
        title: `Make ${c.name} an admin?`,
        body: `${c.name} will be able to rename the group, add people, and remove other members.`,
        confirmLabel: 'Make admin',
        danger: false,
      };
    case 'remove-admin':
      return {
        title: `Remove admin from ${c.name}?`,
        body: `${c.name} will lose the ability to rename the group and manage members.`,
        confirmLabel: 'Remove admin',
        danger: false,
      };
    case 'leave':
      return {
        title: 'Leave group?',
        body: "You won't be able to send or receive messages unless someone adds you back.",
        confirmLabel: 'Leave group',
        danger: true,
      };
    case 'delete-group':
      return {
        title: 'Delete group for everyone?',
        body: 'Permanently deletes this group for all members — all messages, reactions, and member records.',
        confirmLabel: 'Delete for everyone',
        danger: true,
      };
    case 'delete-chat':
      return {
        title: 'Delete chat?',
        body: 'Hides this conversation from your view on this device.',
        confirmLabel: 'Delete',
        danger: true,
      };
  }
}

function MemberMenuItem({
  label,
  onClick,
  danger = false,
}: {
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={[
        'flex w-full items-center px-3 py-2 text-left text-fluid-sm transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        danger
          ? 'text-destructive hover:bg-destructive/10'
          : 'text-foreground hover:bg-secondary',
      ].join(' ')}
    >
      {label}
    </button>
  );
}
