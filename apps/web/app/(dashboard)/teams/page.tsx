'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  Plus,
  Swords,
  ChevronRight,
  X,
  UserPlus,
  Check,
  LogOut,
  Trash2,
  Inbox,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  Crown,
  Save,
  Settings2,
  Star,
  StarOff,
  MoreVertical,
  Clock,
} from 'lucide-react';
import {
  TenantLayout,
  TenantNavbar,
  Footer,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
  Button,
  Input,
} from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { createApiClient } from '@/lib/api/client';
import { QrDisplay } from '@/components/marketing/QrDisplay';
import { ConfirmModal } from '@/components/ConfirmModal';
import { pickMessage } from '@/lib/api-error';
import { teamEligibility, teamCanEnter } from '@/lib/tournaments-helpers';
import {
  KIND_LABEL,
  APPROVAL_LABEL,
  MEMBER_ROLE_LABEL,
  expiryLabel,
  approvalBadgeVariant,
  kindBadgeVariant,
  maxMembersCap,
  seatSummary,
  isValidOptionalHexColor,
  isValidOptionalHttpUrl,
} from '@/lib/team-helpers';

type TeamKind = 'TOURNAMENT' | 'LEAGUE';

interface TeamRow {
  id: string;
  name: string;
  tag: string;
  description: string | null;
  creatorId: string;
  creatorUsername: string | null;
  status: string;
  memberCount: number;
  createdAt: string;
  kind: TeamKind;
  approvalStatus: string;
  approvedAt: string | null;
  approvedBy: string | null;
  rejectionReason: string | null;
  expiresAt: string | null;
  savedAt: string | null;
  leagueId: string | null;
  league?: { id: string; name: string } | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  crestUrl: string | null;
  maxMembers: number;
  homeStationId: string | null;
}

interface TeamMemberRow {
  id: string;
  playerId: string;
  username: string;
  role: string;
  joinedAt: string;
}

interface JoinRequestRow {
  id: string;
  playerId: string;
  username: string;
  message: string | null;
  status: string;
  createdAt: string;
}

interface ApprovalLogRow {
  id: string;
  actorId: string;
  actorRole: string;
  action: string;
  reason: string | null;
  createdAt: string;
}

interface TeamViewer {
  isMember: boolean;
  isCaptain: boolean;
  isViceCaptain: boolean;
  canManage: boolean;
  canApprove: boolean;
  canSave: boolean;
  canTransferCaptain: boolean;
  canDisband: boolean;
}

interface TeamDetail extends TeamRow {
  members: TeamMemberRow[];
  joinRequests: JoinRequestRow[];
  approvalLogs: ApprovalLogRow[];
  viewer: TeamViewer;
}

interface TournamentRow {
  id: string;
  name: string;
  date: string;
  entryFee: number;
  status: string;
  entrantType?: string | null;
  playersPerTeam?: number | null;
  teamEntries?: Array<{ id: string; teamId: string; team?: { id: string; name: string; tag: string } | null }>;
}

function isAdminRole(role: string | undefined): boolean {
  return role === 'admin' || role === 'superadmin';
}

type FilterTab = 'ALL' | 'TOURNAMENT' | 'LEAGUE' | 'PENDING';

const TABS_FOR_PLAYER: Array<{ id: FilterTab; label: string }> = [
  { id: 'ALL', label: 'All teams' },
  { id: 'TOURNAMENT', label: 'Tournament teams' },
  { id: 'LEAGUE', label: 'League teams' },
];

const TABS_FOR_STAFF: Array<{ id: FilterTab; label: string }> = [
  ...TABS_FOR_PLAYER,
  { id: 'PENDING', label: 'Pending approval' },
];

export default function TeamsPage() {
  const { user, status: userStatus } = useCurrentUser();
  const [tab, setTab] = useState<FilterTab>('ALL');
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<TeamDetail | null>(null);
  const [tournaments, setTournaments] = useState<TournamentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // ─── Confirm modal state (replaces window.confirm) ─────────────────────────
  // One shared ConfirmModal drives three destructive/irreversible actions:
  //   - delete team (was Disband)
  //   - remove member (was alert)
  //   - save as league team (was alert)
  type ConfirmKind = 'delete-team' | 'remove-member' | 'save-league';
  interface ConfirmState {
    kind: ConfirmKind;
    title: string;
    description: string;
    confirmLabel: string;
    destructive: boolean;
    /** Payload for the action — shape depends on `kind`. */
    teamId?: string;
    playerId?: string;
    playerName?: string;
  }
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  /** Mobile roster action menu: playerId whose ellipsis menu is open. */
  const [rosterMenuFor, setRosterMenuFor] = useState<string | null>(null);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newKind, setNewKind] = useState<TeamKind>('TOURNAMENT');
  const [newName, setNewName] = useState('');
  const [newTag, setNewTag] = useState('');
  const [newDesc, setNewDesc] = useState('');
  // Staff create-team flow: staff (attendant/admin/superadmin) must pick a
  // captain because StaffUser rows are not Player rows. Players create their
  // own team and never see this picker.
  const [captainQuery, setCaptainQuery] = useState('');
  const [captainMatches, setCaptainMatches] = useState<Array<{ id: string; username: string; isManaged?: boolean; isMinor?: boolean }>>([]);
  const [captainPlayerId, setCaptainPlayerId] = useState<string | null>(null);
  const [captainSearching, setCaptainSearching] = useState(false);
  // Additional members (staff create-team flow): search + multi-select.
  const [extraQuery, setExtraQuery] = useState('');
  const [extraMatches, setExtraMatches] = useState<Array<{ id: string; username: string; isManaged?: boolean; isMinor?: boolean }>>([]);
  const [extraSearching, setExtraSearching] = useState(false);
  // Selected additional members, keyed by id for fast toggle checks.
  const [extraSelected, setExtraSelected] = useState<Record<string, string>>({});

  // Join request modal
  const [joinMessage, setJoinMessage] = useState('');
  const [joinOpen, setJoinOpen] = useState(false);

  // Add-player modal: auto-loaded directory + instant filter + select/deselect all.
  // `addSelected` maps playerId → username for the picked set; `addDirectory`
  // holds the active players fetched on open; `addQuery` filters client-side.
  const [addOpen, setAddOpen] = useState(false);
  const [addSelected, setAddSelected] = useState<Record<string, string>>({});
  const [addDirectory, setAddDirectory] = useState<
    Array<{ id: string; username: string; isManaged?: boolean; isMinor?: boolean; status?: string }>
  >([]);
  const [addEligibility, setAddEligibility] = useState<
    Record<string, { eligible: boolean; reason?: string }>
  >({});
  const [addQuery, setAddQuery] = useState('');
  const [addLoading, setAddLoading] = useState(false);

  // Settings modal (replaces old Edit modal — same PATCH, more fields)
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editTag, setEditTag] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPrimary, setEditPrimary] = useState('');
  const [editSecondary, setEditSecondary] = useState('');
  const [editCrest, setEditCrest] = useState('');
  const [editMaxMembers, setEditMaxMembers] = useState<string>('');
  const [editError, setEditError] = useState<string | null>(null);

  // Reject-team modal (admin+)
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  // Transfer captain modal
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferTargetId, setTransferTargetId] = useState<string>('');

  const isAuthed = !!user;
  const isStaff = !!user && (user.role === 'attendant' || isAdminRole(user.role));
  const isAdmin = isAdminRole(user?.role);
  // Staff must supply a captain when creating a team. Debounced player search.
  const needsCaptainPicker = isStaff;
  useEffect(() => {
    if (!createOpen || !needsCaptainPicker) return;
    const q = captainQuery.trim();
    if (q.length === 0) {
      setCaptainMatches([]);
      setCaptainSearching(false);
      return;
    }
    setCaptainSearching(true);
    const t = setTimeout(async () => {
      try {
        const client = createApiClient();
        const res = await client.GET('/api/v1/players/search', { params: { query: { q } } });
        setCaptainMatches((res.data as unknown as Array<{ id: string; username: string; isManaged?: boolean; isMinor?: boolean }>) ?? []);
      } catch {
        setCaptainMatches([]);
      } finally {
        setCaptainSearching(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [captainQuery, createOpen, needsCaptainPicker]);

  // Debounced username search for the "additional players" picker. Same
  // endpoint as the captain picker; excludes the current captain from results.
  useEffect(() => {
    if (!createOpen || !needsCaptainPicker) return;
    const q = extraQuery.trim();
    if (q.length === 0) {
      setExtraMatches([]);
      setExtraSearching(false);
      return;
    }
    setExtraSearching(true);
    const t = setTimeout(async () => {
      try {
        const client = createApiClient();
        const res = await client.GET('/api/v1/players/search', { params: { query: { q } } });
        const rows =
          (res.data as unknown as Array<{ id: string; username: string; isManaged?: boolean; isMinor?: boolean }>) ?? [];
        setExtraMatches(rows.filter((r) => r.id !== captainPlayerId));
      } catch {
        setExtraMatches([]);
      } finally {
        setExtraSearching(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [extraQuery, createOpen, needsCaptainPicker, captainPlayerId]);

  // Auto-load the active player directory when the Add-player modal opens.
  // Same endpoint + filtering as TournamentRegistrationsModal (take=100, ACTIVE).
  useEffect(() => {
    if (!addOpen) return;
    let cancelled = false;
    queueMicrotask(() => {
      void (async () => {
        setAddLoading(true);
        try {
          const client = createApiClient();
          const res = await client.GET('/api/v1/players', {
            params: { query: { take: 100, skip: 0 } },
          });
          if (cancelled) return;
          const pData = res.data as unknown as
            | { items?: Array<{ id: string; username: string; isManaged?: boolean; isMinor?: boolean; status?: string }> }
            | Array<{ id: string; username: string; isManaged?: boolean; isMinor?: boolean; status?: string }>
            | undefined;
          const rows = Array.isArray(pData) ? pData : pData?.items ?? [];
          const activeRows = rows
            .filter((p) => !p.status || p.status === 'ACTIVE')
            .slice()
            .sort((a, b) => a.username.localeCompare(b.username));
          setAddDirectory(activeRows);

          // Proactive eligibility check — mark players who are already competing
          // in a tournament or league this team is in, so the UI can disable
          // their checkbox and show the reason before submit.
          try {
            if (activeRows.length > 0 && selected?.id) {
              const eligRes = await client.GET('/api/v1/teams/{id}/eligibility', {
                params: {
                  path: { id: selected.id },
                  query: { playerIds: activeRows.map((p) => p.id).join(',') },
                },
              });
              const list = (eligRes.data as unknown as Array<{
                playerId: string;
                eligible: boolean;
                reason?: string;
                conflict?: { username?: string; teamName?: string; tournamentName?: string; leagueName?: string };
              }>) ?? [];
              const map: Record<string, { eligible: boolean; reason?: string }> = {};
              for (const row of list) {
                map[row.playerId] = { eligible: row.eligible, reason: row.reason };
              }
              if (!cancelled) setAddEligibility(map);
            }
          } catch {
            // Non-fatal: the backend 409 on submit remains the authoritative guard.
          }
        } catch {
          if (!cancelled) setAddDirectory([]);
        } finally {
          if (!cancelled) setAddLoading(false);
        }
      })();
    });
    return () => {
      cancelled = true;
    };
  }, [addOpen]);

  const tabs = isStaff ? TABS_FOR_STAFF : TABS_FOR_PLAYER;

  const loadTeams = useCallback(async () => {
    if (!isAuthed) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const client = createApiClient();
      const query: Record<string, string> = {};
      if (tab === 'TOURNAMENT' || tab === 'LEAGUE') query.kind = tab;
      if (tab === 'PENDING') query.approvalStatus = 'PENDING';

      const [teamsRes, tourRes] = await Promise.all([
        client.GET('/api/v1/teams', { params: { query } }),
        client.GET('/api/v1/tournaments'),
      ]);
      if (teamsRes.error) {
        setError('Failed to load teams.');
        return;
      }
      const list = ((teamsRes.data as unknown as TeamRow[]) ?? []).slice();
      setTeams(list);
      // Keep selection if still present, otherwise pick the first.
      setSelectedId((prev) => (prev && list.some((t) => t.id === prev) ? prev : list[0]?.id ?? null));
      setTournaments((tourRes.data as unknown as TournamentRow[]) ?? []);
    } catch {
      setError('Failed to load teams.');
    } finally {
      setLoading(false);
    }
  }, [isAuthed, tab]);

  useEffect(() => {
    queueMicrotask(() => void loadTeams());
  }, [loadTeams]);

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    try {
      const client = createApiClient();
      const res = await client.GET('/api/v1/teams/{id}', { params: { path: { id } } });
      if (res.error || !res.data) {
        setDetail(null);
        return;
      }
      setDetail(res.data as unknown as TeamDetail);
    } catch {
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    queueMicrotask(() => void loadDetail(selectedId));
  }, [selectedId, loadDetail]);

  const selected = useMemo(
    () => teams.find((t) => t.id === selectedId) ?? teams[0] ?? null,
    [teams, selectedId],
  );

  const selectedTournaments = useMemo(() => {
    if (!selected) return [] as TournamentRow[];
    return tournaments.filter((t) => t.teamEntries?.some((e) => e.teamId === selected.id));
  }, [tournaments, selected]);

  const enteredActiveOrUpcoming = useMemo(
    () => selectedTournaments.filter((t) => t.status !== 'completed'),
    [selectedTournaments],
  );
  const enteredPast = useMemo(
    () => selectedTournaments.filter((t) => t.status === 'completed'),
    [selectedTournaments],
  );

  const detailViewer: TeamViewer | null = detail?.viewer ?? null;
  const canManage = detailViewer?.canManage ?? (isCaptainFallback(detail, user?.id) || isAdmin);
  const isMember = detailViewer?.isMember ?? (!!detail && !!user && detail.members.some((m) => m.playerId === user.id));

  // Change the selected team and drop stale detail synchronously (replaces
  // the setDetail(null)-in-effect reset; loadDetail repopulates for the new id).
  const selectTeam = useCallback((id: string | null) => {
    setSelectedId(id);
    setDetail((cur) => (cur && cur.id === id ? cur : null));
  }, []);

  function flash(msg: string) {
    setNotice(msg);
    setError(null);
    window.setTimeout(() => setNotice((cur) => (cur === msg ? null : cur)), 4000);
  }

  // ─── Create ────────────────────────────────────────────────────────────────

  async function createTeam(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;

    // Staff must pick a captain before creating.
    if (needsCaptainPicker && !captainPlayerId) {
      setError('Pick a captain player before creating the team.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const extraIds = Object.keys(extraSelected);
      const client = createApiClient();
      const res = await client.POST('/api/v1/teams', {
        body: {
          name: newName.trim(),
          tag: newTag.trim().toUpperCase(),
          description: newDesc.trim() || undefined,
          kind: newKind,
          // Only sent for staff; players create their own team (captain = self).
          ...(needsCaptainPicker ? { captainPlayerId: captainPlayerId ?? undefined } : {}),
          // Additional roster (staff only) — the API dedupes against the captain
          // and enforces the kind's max-members cap.
          ...(needsCaptainPicker && extraIds.length > 0 ? { initialMemberIds: extraIds } : {}),
        },
      });
      // Capture the raw error before narrowing (openapi-fetch's discriminated
      // response type makes `res.error` narrow to `never` inside this branch
      // after the `if` check).
      // Capture before narrowing — openapi-fetch narrows `res.error` to `never`
      // after the `if (res.error || !res.data)` guard.
      const apiError: unknown = res.error;
      if (apiError || !res.data) {
        // The NestJS GlobalHttpExceptionFilter wraps the HttpException body
        // under `.message` → the real string sits at `error.message.message`
        // (or `error.message` when the filter isn't wrapped). Unwrap both.
        const msg = pickMessage(apiError);
        setError(msg && msg.length > 0 ? msg : 'Failed to create team — name may be taken.');
        return;
      }
      setCreateOpen(false);
      setNewName('');
      setNewTag('');
      setNewDesc('');
      setNewKind('TOURNAMENT');
      setCaptainPlayerId(null);
      setCaptainQuery('');
      setCaptainMatches([]);
      setExtraSelected({});
      setExtraQuery('');
      setExtraMatches([]);
      const created = res.data as unknown as { id: string };
      // Reset to ALL so the newly created team is visible regardless of filter.
      setTab('ALL');
      setSelectedId(created.id);
      await loadTeams();
      flash(
        newKind === 'LEAGUE'
          ? 'League team created — pending admin approval.'
          : 'Tournament team created — pending admin approval.',
      );
    } catch {
      setError('Failed to create team.');
    } finally {
      setBusy(false);
    }
  }

  // ─── Join request ──────────────────────────────────────────────────────────

  async function requestJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/teams/{id}/join-requests', {
        params: { path: { id: selected.id } },
        body: { message: joinMessage.trim() || undefined },
      });
      if (res.error) {
        setError('Could not send join request — maybe already pending or member.');
        return;
      }
      setJoinOpen(false);
      setJoinMessage('');
      await loadDetail(selected.id);
      flash('Join request sent.');
    } catch {
      setError('Could not send join request.');
    } finally {
      setBusy(false);
    }
  }

  // ─── Join request decide ───────────────────────────────────────────────────

  async function decide(requestId: string, approve: boolean) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const path = approve
        ? '/api/v1/teams/{id}/join-requests/{requestId}/approve'
        : '/api/v1/teams/{id}/join-requests/{requestId}/reject';
      const res = await client.POST(path, { params: { path: { id: selected.id, requestId } } });
      if (res.error) {
        setError('Failed to update join request.');
        return;
      }
      await loadDetail(selected.id);
      await loadTeams();
    } catch {
      setError('Failed to update join request.');
    } finally {
      setBusy(false);
    }
  }

  // ─── Members ───────────────────────────────────────────────────────────────

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    const ids = Object.keys(addSelected);
    if (!selected || ids.length === 0) {
      setError('Tick at least one player to add.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      let added = 0;
      for (const playerId of ids) {
        const res = await client.POST('/api/v1/teams/{id}/members', {
          params: { path: { id: selected.id } },
          body: { playerId },
        });
        if (res.error) {
          const msg = addSelected[playerId] ?? playerId;
          setError(
            added === 0
              ? `Could not add ${msg} — the team may be full, or the player is already a member.`
              : `Added ${added} of ${ids.length}. Failed on ${msg}.`,
          );
          await loadDetail(selected.id);
          await loadTeams();
          return;
        }
        added += 1;
      }
      setAddOpen(false);
      setAddSelected({});
      setAddQuery('');
      await loadDetail(selected.id);
      await loadTeams();
      flash(ids.length === 1 ? 'Player added.' : `${ids.length} players added.`);
    } catch {
      setError('Could not add players.');
    } finally {
      setBusy(false);
    }
  }

  /** Performs the DELETE for a member. Called by the confirm modal or directly for self-leave. */
  async function performRemoveMember(teamId: string, playerId: string) {
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.DELETE('/api/v1/teams/{id}/members/{playerId}', {
        params: { path: { id: teamId, playerId } },
      });
      if (res.error) {
        setError('Failed to remove member.');
        return false;
      }
      await loadDetail(teamId);
      await loadTeams();
      return true;
    } catch {
      setError('Failed to remove member.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** Roster Remove button. Self-leave goes straight through; removing someone else opens the modal. */
  async function removeMember(playerId: string, self: boolean, username?: string) {
    if (!selected) return;
    if (self) {
      await performRemoveMember(selected.id, playerId);
      return;
    }
    setConfirmError(null);
    setConfirm({
      kind: 'remove-member',
      title: `Remove ${username ?? 'this player'}?`,
      description: `They will lose access to ${selected.name} and be removed from its roster. Past match results are unaffected.`,
      confirmLabel: 'Remove player',
      destructive: true,
      teamId: selected.id,
      playerId,
      playerName: username,
    });
  }

  // ─── Delete team (was Disband) ─────────────────────────────────────────────

  /** Runs the DELETE for the team. Called by the confirm modal. */
  async function performDeleteTeam(teamId: string) {
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.DELETE('/api/v1/teams/{id}', { params: { path: { id: teamId } } });
      if (res.error) {
        setError('Failed to delete team.');
        return false;
      }
      setSelectedId(null);
      await loadTeams();
      return true;
    } catch {
      setError('Failed to delete team.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** Delete button handler — opens the confirmation modal. */
  function requestDeleteTeam() {
    if (!selected) return;
    setConfirmError(null);
    setConfirm({
      kind: 'delete-team',
      title: `Delete "${selected.name}"?`,
      description:
        'This team will be removed from lists and can no longer accept join requests or tournament entries. Match history and past registrations are preserved for audit.',
      confirmLabel: 'Delete team',
      destructive: true,
      teamId: selected.id,
    });
  }

  // ─── Settings (old Edit + colours/crest/maxMembers) ────────────────────────

  function openEdit() {
    if (!selected) return;
    setEditName(selected.name);
    setEditTag(selected.tag);
    setEditDesc(selected.description ?? '');
    setEditPrimary(selected.primaryColor ?? '');
    setEditSecondary(selected.secondaryColor ?? '');
    setEditCrest(selected.crestUrl ?? '');
    setEditMaxMembers(String(selected.maxMembers));
    setEditError(null);
    setEditOpen(true);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;

    // Client-side validation (server enforces too — this gives instant feedback).
    if (editPrimary.trim() && !isValidOptionalHexColor(editPrimary)) {
      setEditError('Primary colour must be a hex like #1A2B3C, or empty.');
      return;
    }
    if (editSecondary.trim() && !isValidOptionalHexColor(editSecondary)) {
      setEditError('Secondary colour must be a hex like #1A2B3C, or empty.');
      return;
    }
    if (!isValidOptionalHttpUrl(editCrest)) {
      setEditError('Crest URL must start with http:// or https://, or be empty.');
      return;
    }
    const parsedMax = Number(editMaxMembers);
    if (!Number.isInteger(parsedMax) || parsedMax < 2) {
      setEditError('Max members must be an integer of at least 2.');
      return;
    }
    const cap = maxMembersCap(selected.kind);
    if (parsedMax > cap) {
      setEditError(`Max members for ${KIND_LABEL[selected.kind] ?? selected.kind} teams is capped at ${cap}.`);
      return;
    }

    setBusy(true);
    setError(null);
    setEditError(null);
    try {
      const client = createApiClient();
      const res = await client.PATCH('/api/v1/teams/{id}', {
        params: { path: { id: selected.id } },
        body: {
          name: editName.trim(),
          tag: editTag.trim().toUpperCase(),
          description: editDesc.trim() || undefined,
          primaryColor: editPrimary.trim() || undefined,
          secondaryColor: editSecondary.trim() || undefined,
          crestUrl: editCrest.trim() || undefined,
          maxMembers: parsedMax,
        },
      });
      if (res.error) {
        setError('Failed to update team.');
        return;
      }
      setEditOpen(false);
      await loadTeams();
      await loadDetail(selected.id);
      flash('Team updated.');
    } catch {
      setError('Failed to update team.');
    } finally {
      setBusy(false);
    }
  }

  // ─── Approve / reject (admin+) ─────────────────────────────────────────────

  async function approveTeam() {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/teams/{id}/approve', { params: { path: { id: selected.id } } });
      if (res.error) {
        setError('Failed to approve team.');
        return;
      }
      await loadTeams();
      await loadDetail(selected.id);
      flash('Team approved.');
    } catch {
      setError('Failed to approve team.');
    } finally {
      setBusy(false);
    }
  }

  async function rejectTeam(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || rejectReason.trim().length < 2) return;
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/teams/{id}/reject', {
        params: { path: { id: selected.id } },
        body: { reason: rejectReason.trim() },
      });
      if (res.error) {
        setError('Failed to reject team.');
        return;
      }
      setRejectOpen(false);
      setRejectReason('');
      await loadTeams();
      await loadDetail(selected.id);
      flash('Team rejected.');
    } catch {
      setError('Failed to reject team.');
    } finally {
      setBusy(false);
    }
  }

  // ─── Save as league (TOURNAMENT → LEAGUE) ──────────────────────────────────

  /** Performs the POST /save call. Called by the confirm modal. */
  async function performSaveAsLeague(teamId: string) {
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/teams/{id}/save', {
        params: { path: { id: teamId } },
        body: {},
      });
      if (res.error) {
        setError('Failed to save team as a league team.');
        return false;
      }
      await loadTeams();
      await loadDetail(teamId);
      flash('Saved as a league team.');
      return true;
    } catch {
      setError('Failed to save team as a league team.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** Save-as-league button handler — opens the confirmation modal (non-destructive, irreversible). */
  function requestSaveAsLeague() {
    if (!selected) return;
    setConfirmError(null);
    setConfirm({
      kind: 'save-league',
      title: `Save ${selected.name} as a league team?`,
      description:
        'This turns the approved tournament team into a persistent league team. This cannot be undone.',
      confirmLabel: 'Save as league team',
      destructive: false,
      teamId: selected.id,
    });
  }

  // ─── Transfer captaincy ────────────────────────────────────────────────────

  function openTransfer() {
    if (!detail) return;
    setTransferTargetId('');
    setTransferOpen(true);
  }

  async function transferCaptain(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !transferTargetId) return;
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/teams/{id}/transfer-captain', {
        params: { path: { id: selected.id } },
        body: { playerId: transferTargetId },
      });
      if (res.error) {
        setError('Failed to transfer captaincy.');
        return;
      }
      setTransferOpen(false);
      setTransferTargetId('');
      await loadDetail(selected.id);
      await loadTeams();
      flash('Captaincy transferred.');
    } catch {
      setError('Failed to transfer captaincy.');
    } finally {
      setBusy(false);
    }
  }

  // ─── Vice-captain ──────────────────────────────────────────────────────────

  async function setViceCaptain(playerId: string) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/teams/{id}/vice-captain', {
        params: { path: { id: selected.id } },
        body: { playerId },
      });
      if (res.error) {
        setError('Failed to set vice-captain.');
        return;
      }
      await loadDetail(selected.id);
      flash('Vice-captain set.');
    } catch {
      setError('Failed to set vice-captain.');
    } finally {
      setBusy(false);
    }
  }

  async function clearViceCaptain(playerId: string) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.DELETE('/api/v1/teams/{id}/vice-captain/{playerId}', {
        params: { path: { id: selected.id, playerId } },
      });
      if (res.error) {
        setError('Failed to clear vice-captain.');
        return;
      }
      await loadDetail(selected.id);
      flash('Vice-captain cleared.');
    } catch {
      setError('Failed to clear vice-captain.');
    } finally {
      setBusy(false);
    }
  }

  // ─── Enter tournament ──────────────────────────────────────────────────────

  async function enterTournament(tournamentId: string) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/tournaments/{id}/teams/enter', {
        params: { path: { id: tournamentId } },
        body: { teamId: selected.id, paidEntryFee: false },
      });
      const apiError: unknown = res.error;

      // 409 = already entered (duplicate). Treat as success — refresh so the
      // UI shows the "Entered" badge, and don't surface an error.
      const status = (res as { response?: { status?: number } }).response?.status;
      if (status === 409) {
        await loadTeams();
        return;
      }

      if (apiError || !res.data) {
        const msg = pickMessage(apiError);
        setError(msg && msg.length > 0 ? msg : 'Could not enter tournament.');
        return;
      }
      await loadTeams();
    } catch {
      setError('Could not enter tournament.');
    } finally {
      setBusy(false);
    }
  }

  // ─── Render guards ─────────────────────────────────────────────────────────

  if (userStatus === 'loading' || loading) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="p-8 text-fluid-sm text-muted-foreground">Loading teams…</div>
      </TenantLayout>
    );
  }

  if (!user) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="mx-auto max-w-lg rounded-xl border border-border bg-card p-8 text-center">
          <h1 className="text-fluid-xl font-semibold text-foreground">Teams</h1>
          <p className="mt-2 text-fluid-sm text-muted-foreground">
            Sign in to create or join a team.
          </p>
          <Link
            href="/login"
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 text-fluid-sm font-semibold text-primary-foreground"
          >
            Sign in
          </Link>
        </div>
      </TenantLayout>
    );
  }

  const expiry = selected ? expiryLabel(selected.expiresAt) : null;
  const isExpired = expiry === 'Expired';
  // Member count of the currently-selected team. `detail.memberCount` reflects
  // the latest roster; `selected.memberCount` is the list-row fallback.
  const selectedMemberCount = detail?.memberCount ?? selected?.memberCount ?? 0;

  const canSave =
    !!selected &&
    selected.kind === 'TOURNAMENT' &&
    selected.approvalStatus === 'APPROVED' &&
    selected.status === 'ACTIVE' &&
    (detailViewer?.canSave ?? isAdmin) &&
    // API guard: a league team needs at least 2 members. Mirror it here so the
    // button isn't shown for an un-saveable team.
    selectedMemberCount >= 2;

  const rejection = selected?.rejectionReason ?? null;

  // Settings modal max-members cap (for hint/validation)
  const settingsCap = selected ? maxMembersCap(selected.kind) : 7;

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-fluid-xs font-semibold uppercase tracking-[0.3em] text-primary">Teams</p>
            <h1 className="text-fluid-2xl font-semibold leading-tight text-foreground">Your teams</h1>
            <p className="max-w-prose text-fluid-sm text-muted-foreground">
              Create a tournament or league team, manage your roster, approve join requests, and keep
              your team settings up to date. Results feed the leaderboard and standings.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void loadTeams()} className="min-h-[44px]">
              <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
            </Button>
            <Button variant="primary" size="lg" className="min-h-[44px] font-semibold" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden /> Create team
            </Button>
          </div>
        </header>

        {notice ? (
          <div role="status" className="rounded-md border border-[hsl(var(--pos-variance-positive))]/40 bg-[hsl(var(--pos-variance-positive))]/10 px-4 py-3 text-fluid-sm text-foreground">
            {notice}
          </div>
        ) : null}
        {error ? (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
            {error}
          </div>
        ) : null}

        {/* Kind / approval tabs */}
        <div role="tablist" aria-label="Team filter" className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const active = t.id === tab;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setTab(t.id);
                  selectTeam(null);
                }}
                className={[
                  'inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-fluid-sm font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'border-primary bg-primary/10 text-foreground'
                    : 'border-border text-muted-foreground hover:bg-secondary hover:text-foreground',
                ].join(' ')}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[380px_minmax(0,1fr)]">
          <section aria-label="Teams list" className="space-y-2">
            {teams.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-background p-6 text-center text-fluid-sm text-muted-foreground">
                No teams in this view. Create the first one.
              </div>
            ) : (
              teams.map((t) => {
                const isActive = t.id === selected?.id;
                const tExpiry = expiryLabel(t.expiresAt);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectTeam(t.id)}
                    aria-current={isActive ? 'true' : undefined}
                    className={[
                      'flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isActive ? 'border-primary bg-primary/5' : 'border-border/60 hover:bg-secondary/40',
                    ].join(' ')}
                  >
                    <TeamAvatar
                      tag={t.tag}
                      crestUrl={t.crestUrl}
                      primaryColor={t.primaryColor}
                      secondaryColor={t.secondaryColor}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className="truncate text-fluid-sm font-semibold text-foreground">{t.name}</span>
                        <span className="flex items-center gap-1">
                          <Badge variant={kindBadgeVariant(t.kind)}>{KIND_LABEL[t.kind] ?? t.kind}</Badge>
                          <Badge variant={approvalBadgeVariant(t.approvalStatus)}>
                            {APPROVAL_LABEL[t.approvalStatus] ?? t.approvalStatus}
                          </Badge>
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate text-fluid-xs text-muted-foreground">
                        {seatSummary(t.kind, t.memberCount)}
                        {t.creatorUsername ? ` · captain ${t.creatorUsername}` : ''}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-2 text-fluid-xs">
                        {t.status !== 'ACTIVE' ? <Badge variant="muted">{t.status}</Badge> : null}
                        {tExpiry ? (
                          <span className={isExpired ? 'text-destructive' : 'text-muted-foreground'}>
                            <Clock className="me-1 inline h-3 w-3" aria-hidden />
                            {tExpiry}
                          </span>
                        ) : null}
                        {t.savedAt ? (
                          <span className="text-muted-foreground">
                            <Save className="me-1 inline h-3 w-3" aria-hidden />
                            Saved
                          </span>
                        ) : null}
                        {t.league ? (
                          <span className="text-muted-foreground">League: {t.league.name}</span>
                        ) : null}
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </section>

          <section aria-label="Team detail">
            {detailLoading ? (
              <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-border p-8 text-fluid-sm text-muted-foreground">
                Loading team…
              </div>
            ) : detail ? (
              <Card className="h-full border-border/60">
                <CardHeader className="flex-row items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <TeamAvatar
                      tag={detail.tag}
                      crestUrl={detail.crestUrl}
                      primaryColor={detail.primaryColor}
                      secondaryColor={detail.secondaryColor}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <CardTitle className="flex flex-wrap items-center gap-2 text-fluid-lg">
                        <span className="truncate">{detail.name}</span>
                        <Badge variant={kindBadgeVariant(detail.kind)}>{KIND_LABEL[detail.kind] ?? detail.kind}</Badge>
                        <Badge variant={approvalBadgeVariant(detail.approvalStatus)}>
                          {APPROVAL_LABEL[detail.approvalStatus] ?? detail.approvalStatus}
                        </Badge>
                      </CardTitle>
                      <p className="mt-0.5 text-fluid-xs text-muted-foreground">
                        Captain {detail.creatorUsername ?? '—'} · {seatSummary(detail.kind, detail.memberCount)}
                        {detail.league ? ` · ${detail.league.name}` : ''}
                      </p>
                      {detail.description ? (
                        <p className="mt-1 text-fluid-xs text-muted-foreground">{detail.description}</p>
                      ) : null}
                      {expiry ? (
                        <p className={`mt-1 text-fluid-xs ${isExpired ? 'text-destructive' : 'text-muted-foreground'}`}>
                          <Clock className="me-1 inline h-3 w-3" aria-hidden />
                          {expiry}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {canManage ? (
                      <>
                        <Button size="sm" variant="outline" onClick={openEdit} className="min-h-[44px]">
                          <Settings2 className="h-3.5 w-3.5" aria-hidden /> Settings
                        </Button>
                        {detail.viewer.canTransferCaptain && detail.members.length >= 2 ? (
                          <Button size="sm" variant="outline" onClick={openTransfer} className="min-h-[44px]">
                            <Crown className="h-3.5 w-3.5" aria-hidden /> Transfer captaincy
                          </Button>
                        ) : null}
                        {detail.viewer.canDisband ? (
                          <Button size="sm" variant="destructive" onClick={requestDeleteTeam} loading={busy} className="min-h-[44px]">
                            <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
                          </Button>
                        ) : null}
                      </>
                    ) : null}
                    {detail.leagueId ? (
                      <Link
                        href={`/fixtures?view=leagues&league=${detail.leagueId}&when=upcoming`}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-border px-3 text-fluid-xs font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Fixtures <ChevronRight className="h-3 w-3" aria-hidden />
                      </Link>
                    ) : null}
                    {canManage ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setAddSelected({});
                          setAddQuery('');
                          setAddDirectory([]);
                          setAddEligibility({});
                          setAddOpen(true);
                        }}
                        className="min-h-[44px]"
                      >
                        <UserPlus className="h-3.5 w-3.5" aria-hidden /> Add player
                      </Button>
                    ) : null}
                    {!isMember && user?.role === 'player' ? (
                      <Button size="sm" className="min-h-[44px] font-semibold" onClick={() => setJoinOpen(true)}>
                        <Users className="h-3.5 w-3.5" aria-hidden /> Request to join
                      </Button>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="space-y-5">
                  {/* Approval banner + admin actions */}
                  {detail.approvalStatus === 'PENDING' ? (
                    <div className="rounded-xl border border-warning/40 bg-warning/10 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
                            <ShieldAlert className="h-4 w-4 text-warning" aria-hidden />
                            Awaiting admin approval
                          </h3>
                          <p className="mt-0.5 text-fluid-xs text-muted-foreground">
                            Tournament entry requires an approved team. An admin will review the squad.
                          </p>
                        </div>
                        {isAdmin ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <Button size="sm" variant="primary" onClick={() => void approveTeam()} loading={busy} className="min-h-[44px]">
                              <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Approve
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setRejectOpen(true)} disabled={busy} className="min-h-[44px]">
                              <X className="h-3.5 w-3.5" aria-hidden /> Reject
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  {detail.approvalStatus === 'REJECTED' ? (
                    <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-4">
                      <h3 className="flex items-center gap-2 text-fluid-sm font-semibold text-destructive">
                        <ShieldAlert className="h-4 w-4" aria-hidden />
                        Team rejected
                      </h3>
                      {rejection ? (
                        <p className="mt-1 text-fluid-sm text-foreground">Reason: {rejection}</p>
                      ) : null}
                      {isAdmin ? (
                        <div className="mt-3">
                          <Button size="sm" variant="primary" onClick={() => void approveTeam()} loading={busy} className="min-h-[44px]">
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Approve anyway
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {/* Save-as-league */}
                  {canSave ? (
                    <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
                            <Save className="h-4 w-4 text-primary" aria-hidden />
                            Promote to a league team
                          </h3>
                          <p className="mt-0.5 text-fluid-xs text-muted-foreground">
                            Turn this approved tournament team into a persistent league team. This cannot be undone.
                          </p>
                        </div>
                        <Button size="sm" variant="primary" onClick={requestSaveAsLeague} loading={busy} className="min-h-[44px]">
                          <Save className="h-3.5 w-3.5" aria-hidden /> Save as league team
                        </Button>
                      </div>
                    </div>
                  ) : detail &&
                    detail.kind === 'TOURNAMENT' &&
                    detail.approvalStatus === 'APPROVED' &&
                    detail.status === 'ACTIVE' &&
                    (detailViewer?.canSave ?? isAdmin) &&
                    selectedMemberCount < 2 ? (
                    <div className="rounded-xl border border-warning/40 bg-warning/10 p-4">
                      <h3 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
                        <Save className="h-4 w-4 text-warning" aria-hidden />
                        Add a second member to promote this team
                      </h3>
                      <p className="mt-0.5 text-fluid-xs text-muted-foreground">
                        A league team needs at least <strong className="text-foreground">2 members</strong> (captain + one
                        more). Add a player to the roster first, then save this team as a league team.
                      </p>
                    </div>
                  ) : null}

                  {/* Roster */}
                  <div>
                    <h3 className="mb-2 text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Roster ({detail.memberCount}/{detail.maxMembers})
                    </h3>
                    <ul className="divide-y divide-border/60 rounded-md border border-border/60">
                      {detail.members.map((m) => {
                        const isSelf = user?.id === m.playerId;
                        const isCap = m.role === 'CAPTAIN';
                        const isVice = m.role === 'VICE_CAPTAIN';
                        const canSetVice = canManage && !isCap && !isVice;
                        return (
                          <li
                            key={m.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-fluid-sm"
                          >
                            <span className="flex min-w-0 items-center gap-2 text-foreground">
                              {isCap ? (
                                <Crown className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                              ) : isVice ? (
                                <Star className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                              ) : (
                                <Users className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                              )}
                              <span className="truncate">{m.username}</span>
                              {isCap ? (
                                <Badge variant="default">{MEMBER_ROLE_LABEL.CAPTAIN}</Badge>
                              ) : null}
                              {isVice ? (
                                <Badge variant="muted">{MEMBER_ROLE_LABEL.VICE_CAPTAIN}</Badge>
                              ) : null}
                            </span>

                            {/* Desktop: inline tinted-outline actions */}
                            <span className="hidden shrink-0 flex-wrap items-center gap-1.5 md:flex">
                              {canSetVice ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => void setViceCaptain(m.playerId)}
                                  className="min-h-[44px] border-primary/50 bg-primary/10 text-primary hover:bg-primary/20"
                                  aria-label={`Make ${m.username} vice-captain`}
                                >
                                  <Star className="h-3.5 w-3.5" aria-hidden /> Make vice-captain
                                </Button>
                              ) : null}
                              {canManage && isVice ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => void clearViceCaptain(m.playerId)}
                                  className="min-h-[44px] border-warning/50 bg-warning/10 text-warning hover:bg-warning/20"
                                  aria-label={`Clear vice-captain ${m.username}`}
                                >
                                  <StarOff className="h-3.5 w-3.5" aria-hidden /> Clear vice-captain
                                </Button>
                              ) : null}
                              {canManage && !isCap ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setTransferTargetId(m.playerId);
                                    setTransferOpen(true);
                                  }}
                                  className="min-h-[44px] border-primary/50 bg-primary/10 text-primary hover:bg-primary/20"
                                  aria-label={`Transfer captaincy to ${m.username}`}
                                >
                                  <Crown className="h-3.5 w-3.5" aria-hidden /> Make captain
                                </Button>
                              ) : null}
                              {canManage || isSelf ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => void removeMember(m.playerId, isSelf, m.username)}
                                  className="min-h-[44px] border-destructive/50 bg-destructive/10 text-destructive hover:bg-destructive/20"
                                  aria-label={isSelf ? 'Leave team' : `Remove ${m.username}`}
                                >
                                  <LogOut className="h-3.5 w-3.5" aria-hidden />
                                  {isSelf ? 'Leave' : 'Remove'}
                                </Button>
                              ) : null}
                            </span>

                            {/* Mobile: ellipsis for role actions + standalone Trash2 remove */}
                            <span className="relative flex shrink-0 items-center gap-0.5 md:hidden">
                              {canSetVice || isVice || (canManage && !isCap) ? (
                                <button
                                  type="button"
                                  onClick={() => setRosterMenuFor((cur) => (cur === m.id ? null : m.id))}
                                  aria-label={`Role actions for ${m.username}`}
                                  aria-haspopup="menu"
                                  aria-expanded={rosterMenuFor === m.id}
                                  className="inline-flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  <MoreVertical className="h-4 w-4" aria-hidden />
                                </button>
                              ) : null}
                              {canManage || isSelf ? (
                                <button
                                  type="button"
                                  onClick={() => void removeMember(m.playerId, isSelf, m.username)}
                                  aria-label={isSelf ? 'Leave team' : `Remove ${m.username}`}
                                  className="inline-flex h-11 w-11 items-center justify-center rounded-md text-destructive hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  <Trash2 className="h-4 w-4" aria-hidden />
                                </button>
                              ) : null}
                              {rosterMenuFor === m.id ? (
                                <div
                                  role="menu"
                                  className="absolute end-0 top-full z-40 mt-1 min-w-[200px] rounded-md border border-border bg-background py-1 shadow-xl"
                                >
                                  {canSetVice ? (
                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => {
                                        setRosterMenuFor(null);
                                        void setViceCaptain(m.playerId);
                                      }}
                                      className="flex w-full min-h-[44px] items-center gap-2 px-3 text-left text-fluid-sm text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    >
                                      <Star className="h-4 w-4 text-primary" aria-hidden /> Make vice-captain
                                    </button>
                                  ) : null}
                                  {canManage && isVice ? (
                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => {
                                        setRosterMenuFor(null);
                                        void clearViceCaptain(m.playerId);
                                      }}
                                      className="flex w-full min-h-[44px] items-center gap-2 px-3 text-left text-fluid-sm text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    >
                                      <StarOff className="h-4 w-4 text-warning" aria-hidden /> Clear vice-captain
                                    </button>
                                  ) : null}
                                  {canManage && !isCap ? (
                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => {
                                        setRosterMenuFor(null);
                                        setTransferTargetId(m.playerId);
                                        setTransferOpen(true);
                                      }}
                                      className="flex w-full min-h-[44px] items-center gap-2 px-3 text-left text-fluid-sm text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    >
                                      <Crown className="h-4 w-4 text-primary" aria-hidden /> Make captain
                                    </button>
                                  ) : null}
                                </div>
                              ) : null}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {/* Join requests (managers only) */}
                  {canManage ? (
                    <div>
                      <h3 className="mb-2 flex items-center gap-1.5 text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                        <Inbox className="h-3.5 w-3.5" aria-hidden /> Pending join requests ({detail.joinRequests.length})
                      </h3>
                      {detail.joinRequests.length === 0 ? (
                        <p className="text-fluid-sm italic text-muted-foreground">No pending requests.</p>
                      ) : (
                        <ul className="space-y-2">
                          {detail.joinRequests.map((r) => (
                            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 bg-background/50 px-3 py-2">
                              <div className="min-w-0">
                                <p className="text-fluid-sm font-semibold text-foreground">{r.username}</p>
                                {r.message ? <p className="text-fluid-xs text-muted-foreground">{r.message}</p> : null}
                              </div>
                              <div className="flex items-center gap-2">
                                <Button size="sm" variant="primary" onClick={() => void decide(r.id, true)} loading={busy} className="min-h-[44px]">
                                  <Check className="h-3.5 w-3.5" aria-hidden /> Approve
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => void decide(r.id, false)} loading={busy} className="min-h-[44px]">
                                  <X className="h-3.5 w-3.5" aria-hidden /> Reject
                                </Button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : null}

                  {/* Tournaments */}
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Tournaments
                      </h3>
                      <Link
                        href="/tournaments"
                        className="inline-flex min-h-[44px] items-center text-fluid-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        All tournaments
                      </Link>
                    </div>

                    {/* League */}
                    {detail.leagueId ? (
                      <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0">
                            <h4 className="text-fluid-sm font-semibold text-foreground">
                              {detail.league?.name ?? 'League competition'}
                            </h4>
                            <p className="mt-0.5 text-fluid-xs text-muted-foreground">
                              This team competes in a persistent league. View upcoming fixtures and standings.
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/fixtures?view=leagues&league=${detail.leagueId}&when=upcoming`}
                              className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-border px-3 text-fluid-xs font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              Upcoming fixtures
                            </Link>
                            <Link
                              href="/leaderboard"
                              className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-border px-3 text-fluid-xs font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              Standings
                            </Link>
                          </div>
                        </div>
                      </div>
                    ) : null}

                    {/* Active & upcoming (entered) */}
                    <div>
                      <h4 className="mb-1 text-fluid-xs font-semibold text-muted-foreground">
                        Active &amp; upcoming ({enteredActiveOrUpcoming.length})
                      </h4>
                      {enteredActiveOrUpcoming.length === 0 ? (
                        <p className="text-fluid-sm text-muted-foreground">
                          Not entered in any active or upcoming tournament yet.{' '}
                          <Link href="/tournaments" className="text-primary hover:underline">
                            Browse tournaments
                          </Link>
                          .
                        </p>
                      ) : (
                        <ul className="space-y-1">
                          {enteredActiveOrUpcoming.map((t) => (
                            <li
                              key={t.id}
                              className="flex items-center justify-between gap-2 rounded-md border border-border/60 px-3 py-2 text-fluid-sm"
                            >
                              <span className="min-w-0 flex-1 truncate text-foreground">{t.name}</span>
                              <span className="flex items-center gap-2 text-fluid-xs text-muted-foreground">
                                <Badge variant={t.status === 'active' ? 'warning' : 'default'}>
                                  {t.status}
                                </Badge>
                                <Link
                                  href={`/tournaments/${t.id}/bracket`}
                                  className="inline-flex min-h-[44px] items-center text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  Bracket
                                </Link>
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Past / completed (entered) — expanded so API-loaded history is visible */}
                    {enteredPast.length > 0 ? (
                      <div className="rounded-md border border-border/60 bg-background/40 p-3">
                        <h4 className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Past tournaments ({enteredPast.length})
                        </h4>
                        <ul className="mt-2 space-y-1">
                          {enteredPast.map((t) => (
                            <li
                              key={t.id}
                              className="flex items-center justify-between gap-2 rounded-md border border-border/60 px-3 py-2 text-fluid-sm"
                            >
                              <span className="min-w-0 flex-1 truncate text-muted-foreground">{t.name}</span>
                              <span className="flex items-center gap-2 text-fluid-xs text-muted-foreground">
                                <Badge variant="muted">completed</Badge>
                                <Link
                                  href={`/tournaments/${t.id}/bracket`}
                                  className="inline-flex min-h-[44px] items-center text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  Bracket
                                </Link>
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    {/* Upcoming tournaments — enter list (managers only) */}
                    {canManage ? (
                      <div>
                        <h4 className="mb-1 text-fluid-xs font-semibold text-muted-foreground">
                          Enter an upcoming tournament
                        </h4>
                        {tournaments.filter((t) => t.status === 'upcoming').length === 0 ? (
                          <p className="text-fluid-xs italic text-muted-foreground">
                            No upcoming tournaments.
                          </p>
                        ) : (
                          <ul className="space-y-1">
                            {tournaments
                              .filter((t) => t.status === 'upcoming')
                              .map((t) => {
                                const entered = t.teamEntries?.some(
                                  (e) => e.teamId === selected?.id,
                                );
                                return (
                                  <li
                                    key={t.id}
                                    className="flex items-center justify-between gap-2 rounded-md border border-border/60 px-3 py-2"
                                  >
                                    <span className="min-w-0 flex-1 truncate text-fluid-sm text-foreground">
                                      {t.name}
                                    </span>
                                    {entered ? (
                                      <Badge variant="success">Entered</Badge>
                                    ) : !teamCanEnter(t.entrantType) ? (
                                      <Badge variant="muted">Players only</Badge>
                                    ) : (
                                      (() => {
                                        const elig = teamEligibility(
                                          detail.memberCount,
                                          t.playersPerTeam,
                                        );
                                        return elig.ok ? (
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => void enterTournament(t.id)}
                                            loading={busy}
                                            className="min-h-[44px]"
                                          >
                                            <Swords className="h-3.5 w-3.5" aria-hidden /> Enter
                                          </Button>
                                        ) : (
                                          <span className="text-fluid-xs text-muted-foreground">
                                            {elig.reason}
                                          </span>
                                        );
                                      })()
                                    )}
                                  </li>
                                );
                              })}
                          </ul>
                        )}
                      </div>
                    ) : null}
                  </div>

                  {/* Approval audit log (admin only) */}
                  {isAdmin && detail.approvalLogs.length > 0 ? (
                    <details className="rounded-md border border-border/60 bg-background/40 p-3">
                      <summary className="cursor-pointer text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Approval history ({detail.approvalLogs.length})
                      </summary>
                      <ul className="mt-2 space-y-1 text-fluid-xs text-muted-foreground">
                        {detail.approvalLogs.map((l) => (
                          <li key={l.id}>
                            {new Date(l.createdAt).toLocaleString()} · {l.action}
                            {l.reason ? ` · ${l.reason}` : ''}
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}

                  {/* QR invite (existing behaviour) */}
                  <div className="rounded-xl border border-border/60 bg-background/50 p-5">
                    <div className="mb-3">
                      <h3 className="text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">Invite &amp; join</h3>
                      <p className="mt-1 text-fluid-xs text-muted-foreground">
                        Share this QR — players scan it with the /scan page to open this team.
                      </p>
                    </div>
                    <QrDisplay payload={{ kind: 'team-join', teamId: detail.id }} caption={`Scan to join ${detail.name}`} size={160} />
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-border p-8 text-fluid-sm text-muted-foreground">
                Select a team to see its roster and tournaments.
              </div>
            )}
          </section>
        </div>
      </div>

      {/* ── Create team modal ─────────────────────────────────────────────── */}
      {createOpen ? (
        <Modal title="Create team" onClose={() => !busy && setCreateOpen(false)} icon={<Plus className="h-5 w-5 text-primary" aria-hidden />}>
          <form onSubmit={createTeam} className="space-y-3">
            <div>
              <span className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Team type</span>
              <div className="mt-1 grid grid-cols-2 gap-2">
                {(['TOURNAMENT', 'LEAGUE'] as const).map((k) => {
                  const active = newKind === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setNewKind(k)}
                      aria-pressed={active}
                      className={[
                        'min-h-[44px] rounded-md border px-3 text-fluid-sm font-medium transition-colors',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        active ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:bg-secondary',
                      ].join(' ')}
                    >
                      {KIND_LABEL[k]}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-fluid-xs text-muted-foreground">
                Tournament teams expire after 10 days unless saved. League teams are persistent.
              </p>
            </div>
            <div>
              <label htmlFor="team-name" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Team name</label>
              <Input id="team-name" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Estate XI" required className="mt-1 min-h-[44px]" />
            </div>
            <div>
              <label htmlFor="team-tag" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Tag (1–4 chars)</label>
              <Input id="team-tag" value={newTag} onChange={(e) => setNewTag(e.target.value.toUpperCase().slice(0, 4))} placeholder="EX" required maxLength={4} className="mt-1 min-h-[44px] font-mono" />
            </div>
            <div>
              <label htmlFor="team-desc" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Description (optional)</label>
              <Input id="team-desc" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Friday knockout crew" className="mt-1 min-h-[44px]" />
            </div>
            {needsCaptainPicker ? (
              <div>
                <label htmlFor="team-captain" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Captain player (required for staff)
                </label>
                {captainPlayerId ? (
                  <div className="mt-1 flex items-center justify-between gap-2 rounded-md border border-primary/50 bg-primary/10 px-3 py-2 text-fluid-sm">
                    <span className="truncate font-semibold text-foreground">
                      {captainMatches.find((m) => m.id === captainPlayerId)?.username ?? captainPlayerId}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCaptainPlayerId(null);
                        setCaptainQuery('');
                        setCaptainMatches([]);
                      }}
                      className="rounded-md px-2 py-1 text-fluid-xs text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Change
                    </button>
                  </div>
                ) : (
                  <>
                    <Input
                      id="team-captain"
                      value={captainQuery}
                      onChange={(e) => setCaptainQuery(e.target.value)}
                      placeholder="Search username…"
                      className="mt-1 min-h-[44px]"
                    />
                    {captainQuery.trim().length > 0 ? (
                      <ul className="mt-1 max-h-40 overflow-y-auto rounded-md border border-border bg-background py-1 text-fluid-sm">
                        {captainSearching ? (
                          <li className="px-3 py-2 text-fluid-xs text-muted-foreground">Searching…</li>
                        ) : captainMatches.length === 0 ? (
                          <li className="px-3 py-2 text-fluid-xs italic text-muted-foreground">No players match.</li>
                        ) : (
                          captainMatches.map((m) => (
                            <li key={m.id}>
                              <button
                                type="button"
                                onClick={() => setCaptainPlayerId(m.id)}
                                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                <span className="truncate">{m.username}</span>
                                {m.isMinor ? <span className="text-fluid-xs text-muted-foreground">minor</span> : null}
                              </button>
                            </li>
                          ))
                        )}
                      </ul>
                    ) : null}
                  </>
                )}
                <p className="mt-1 text-fluid-xs text-muted-foreground">
                  Staff accounts are not Player rows — pick the player who will be the team captain.
                </p>
              </div>
            ) : null}
            {needsCaptainPicker ? (
              <div>
                <label
                  htmlFor="team-extra"
                  className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  Additional players (optional)
                </label>

                {/* Chips for picked extras */}
                {Object.keys(extraSelected).length > 0 ? (
                  <ul className="mt-1 flex flex-wrap gap-1">
                    {Object.entries(extraSelected).map(([id, username]) => (
                      <li key={id}>
                        <button
                          type="button"
                          onClick={() =>
                            setExtraSelected((cur) => {
                              const next = { ...cur };
                              delete next[id];
                              return next;
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-primary/50 bg-primary/10 px-2 py-1 text-fluid-xs text-primary hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          aria-label={`Remove ${username}`}
                        >
                          {username} <span aria-hidden>×</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}

                <Input
                  id="team-extra"
                  value={extraQuery}
                  onChange={(e) => setExtraQuery(e.target.value)}
                  placeholder="Search username to add members…"
                  className="mt-1 min-h-[44px]"
                />
                {extraQuery.trim().length > 0 ? (
                  <ul className="mt-1 max-h-48 overflow-y-auto rounded-md border border-border bg-background py-1 text-fluid-sm">
                    {extraSearching ? (
                      <li className="px-3 py-2 text-fluid-xs text-muted-foreground">Searching…</li>
                    ) : extraMatches.length === 0 ? (
                      <li className="px-3 py-2 text-fluid-xs italic text-muted-foreground">No players match.</li>
                    ) : (
                      extraMatches.map((m) => {
                        const picked = !!extraSelected[m.id];
                        return (
                          <li key={m.id}>
                            <button
                              type="button"
                              onClick={() =>
                                setExtraSelected((cur) => {
                                  if (cur[m.id]) {
                                    const next = { ...cur };
                                    delete next[m.id];
                                    return next;
                                  }
                                  return { ...cur, [m.id]: m.username };
                                })
                              }
                              aria-pressed={picked}
                              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <span className="flex items-center gap-2">
                                <span
                                  aria-hidden
                                  className={[
                                    'inline-flex h-4 w-4 items-center justify-center rounded border',
                                    picked ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                                  ].join(' ')}
                                >
                                  {picked ? '✓' : ''}
                                </span>
                                <span className="truncate">{m.username}</span>
                              </span>
                              <span className="flex items-center gap-1 text-fluid-xs text-muted-foreground">
                                {m.isManaged ? <span>managed</span> : null}
                                {m.isMinor ? <span>minor</span> : null}
                              </span>
                            </button>
                          </li>
                        );
                      })
                    )}
                  </ul>
                ) : null}
                <p className="mt-1 text-fluid-xs text-muted-foreground">
                  Pick any players to add as members at creation time. You can add more later from
                  the team roster.
                </p>
              </div>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setCreateOpen(false)} disabled={busy} className="min-h-[44px]">Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={busy} className="min-h-[44px]">Create team</Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {/* ── Join request modal ────────────────────────────────────────────── */}
      {joinOpen && detail ? (
        <Modal title={`Request to join ${detail.name}`} onClose={() => !busy && setJoinOpen(false)}>
          <form onSubmit={requestJoin} className="space-y-3">
            <div>
              <label htmlFor="join-msg" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Message (optional)</label>
              <Input id="join-msg" value={joinMessage} onChange={(e) => setJoinMessage(e.target.value)} placeholder="I play EA FC, want to join" className="mt-1 min-h-[44px]" />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setJoinOpen(false)} disabled={busy} className="min-h-[44px]">Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={busy} className="min-h-[44px]">Send request</Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {/* ── Add player modal ──────────────────────────────────────────────── */}
      {addOpen && detail ? (() => {
        const memberIds = new Set(detail.members.map((m) => m.playerId));
        const remainingSeats = Math.max(0, detail.maxMembers - detail.memberCount);
        const q = addQuery.trim().toLowerCase();
        const available = addDirectory.filter((p) => !memberIds.has(p.id));
        const filtered = q
          ? available.filter(
              (p) => p.username.toLowerCase().includes(q) || p.id.toLowerCase().includes(q),
            )
          : available;
        const selectedCount = Object.keys(addSelected).length;
        // Select-all should never exceed remaining seats.
        const bulkTarget = Math.min(filtered.length, remainingSeats);
        const allSelected =
          filtered.length > 0 &&
          filtered.slice(0, bulkTarget).every((p) => !!addSelected[p.id]);

        function toggle(id: string, username: string) {
          const elig = addEligibility[id];
          if (elig && !elig.eligible) return;
          setAddSelected((cur) => {
            if (cur[id]) {
              const next = { ...cur };
              delete next[id];
              return next;
            }
            if (Object.keys(cur).length >= remainingSeats) return cur;
            return { ...cur, [id]: username };
          });
        }

        function setVisible(next: boolean) {
          setAddSelected((cur) => {
            if (!next) {
              const copy = { ...cur };
              for (const p of filtered) delete copy[p.id];
              return copy;
            }
            const copy = { ...cur };
            let count = Object.keys(copy).length;
            for (const p of filtered) {
              if (count >= remainingSeats) break;
              const elig = addEligibility[p.id];
              if (elig && !elig.eligible) continue;
              if (!copy[p.id]) {
                copy[p.id] = p.username;
                count += 1;
              }
            }
            return copy;
          });
        }

        return (
          <Modal title={`Add player to ${detail.name}`} onClose={() => !busy && setAddOpen(false)}>
            <p className="text-fluid-xs text-muted-foreground">
              Pick one or more players to add to the roster.{' '}
              <strong className="text-foreground">{remainingSeats}</strong> seat
              {remainingSeats === 1 ? '' : 's'} remaining. Can&apos;t find them?{' '}
              <Link
                href={addQuery.trim() ? `/users?q=${encodeURIComponent(addQuery.trim())}` : '/users'}
                className="text-primary hover:underline"
              >
                Open Users
              </Link>{' '}
              for the full directory.
            </p>

            <form onSubmit={addMember} className="mt-3 space-y-3">
              {/* Search filter */}
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden>
                  ⌕
                </span>
                <Input
                  id="add-player-search"
                  value={addQuery}
                  onChange={(e) => setAddQuery(e.target.value)}
                  placeholder="Filter by username…"
                  autoComplete="off"
                  className="min-h-[44px] pl-8"
                />
              </div>

              {/* Header + Select/Deselect all */}
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Players — tick to add ({selectedCount}/{remainingSeats} seats)
                </h3>
                {filtered.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setVisible(!allSelected)}
                    disabled={busy || remainingSeats === 0}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-border px-3 text-fluid-xs font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {allSelected ? 'Deselect all' : 'Select all'}
                  </button>
                ) : null}
              </div>

              {/* Directory list */}
              {addLoading ? (
                <p className="text-fluid-sm text-muted-foreground">Loading players…</p>
              ) : filtered.length === 0 ? (
                <p className="text-fluid-sm italic text-muted-foreground">
                  {q
                    ? 'No players match your filter.'
                    : remainingSeats === 0
                      ? 'This team is already at its maximum member count.'
                      : 'No active players available to add.'}
                </p>
              ) : (
                <ul className="max-h-56 divide-y divide-border/60 overflow-y-auto rounded-md border border-border/60">
                  {filtered.map((p) => {
                    const picked = !!addSelected[p.id];
                    const atCap = !picked && selectedCount >= remainingSeats;
                    const elig = addEligibility[p.id];
                    const ineligible = elig != null && !elig.eligible;
                    const disabled = busy || atCap || ineligible;
                    return (
                      <li key={p.id}>
                        <label
                          className={[
                            'flex items-center justify-between gap-2 px-3 py-2 text-fluid-sm transition-colors',
                            disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-secondary/40',
                          ].join(' ')}
                          title={ineligible ? elig?.reason : undefined}
                        >
                          <span className="flex min-w-0 items-center gap-3">
                            <input
                              type="checkbox"
                              checked={picked}
                              disabled={disabled}
                              onChange={() => toggle(p.id, p.username)}
                              className="h-4 w-4 shrink-0 accent-[hsl(var(--primary))]"
                              aria-label={`${picked ? 'Uncheck' : 'Check'} ${p.username}`}
                            />
                            <span className="truncate font-medium text-foreground">{p.username}</span>
                            {p.isManaged ? <Badge variant="default">Managed</Badge> : null}
                            {p.isMinor ? <Badge variant="warning">Minor</Badge> : null}
                          </span>
                          <span className="flex shrink-0 items-center gap-2 text-fluid-xs text-muted-foreground">
                            {ineligible ? (
                              <span
                                className="max-w-[200px] truncate text-warning"
                                title={elig?.reason}
                              >
                                Already competing
                              </span>
                            ) : picked ? (
                              <Badge variant="success">Will add</Badge>
                            ) : null}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setAddOpen(false)} disabled={busy} className="min-h-[44px]">
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={busy}
                  disabled={selectedCount === 0}
                  className="min-h-[44px]"
                >
                  Add {selectedCount > 1 ? `${selectedCount} players` : 'player'}
                </Button>
              </div>
            </form>
          </Modal>
        );
      })() : null}

      {/* ── Team settings modal ───────────────────────────────────────────── */}
      {editOpen && detail ? (
        <Modal title={`Team settings — ${detail.name}`} onClose={() => !busy && setEditOpen(false)}>
          <form onSubmit={saveEdit} className="space-y-3">
            <div>
              <label htmlFor="edit-name" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Team name</label>
              <Input id="edit-name" value={editName} onChange={(e) => setEditName(e.target.value)} required className="mt-1 min-h-[44px]" />
            </div>
            <div>
              <label htmlFor="edit-tag" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Tag</label>
              <Input id="edit-tag" value={editTag} onChange={(e) => setEditTag(e.target.value.toUpperCase().slice(0, 4))} required maxLength={4} className="mt-1 min-h-[44px] font-mono" />
            </div>
            <div>
              <label htmlFor="edit-desc" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Description</label>
              <Input id="edit-desc" value={editDesc} onChange={(e) => setEditDesc(e.target.value)} className="mt-1 min-h-[44px]" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="edit-primary" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Primary colour</label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    id="edit-primary"
                    type="color"
                    aria-label="Primary colour picker"
                    value={/^#[0-9a-fA-F]{6}$/.test(editPrimary) ? editPrimary : '#000000'}
                    onChange={(e) => setEditPrimary(e.target.value)}
                    className="h-11 w-12 cursor-pointer rounded-md border border-input bg-background"
                  />
                  <Input
                    value={editPrimary}
                    onChange={(e) => setEditPrimary(e.target.value)}
                    placeholder="#1A2B3C"
                    className="min-h-[44px] font-mono"
                    aria-label="Primary colour hex"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="edit-secondary" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Secondary colour</label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    id="edit-secondary"
                    type="color"
                    aria-label="Secondary colour picker"
                    value={/^#[0-9a-fA-F]{6}$/.test(editSecondary) ? editSecondary : '#ffffff'}
                    onChange={(e) => setEditSecondary(e.target.value)}
                    className="h-11 w-12 cursor-pointer rounded-md border border-input bg-background"
                  />
                  <Input
                    value={editSecondary}
                    onChange={(e) => setEditSecondary(e.target.value)}
                    placeholder="#F3F4F6"
                    className="min-h-[44px] font-mono"
                    aria-label="Secondary colour hex"
                  />
                </div>
              </div>
            </div>
            <div>
              <label htmlFor="edit-crest" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Crest URL (optional)</label>
              <Input id="edit-crest" value={editCrest} onChange={(e) => setEditCrest(e.target.value)} placeholder="https://…/crest.png" className="mt-1 min-h-[44px]" />
            </div>
            <div>
              <label htmlFor="edit-max" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Max members (2–{settingsCap})
              </label>
              <Input
                id="edit-max"
                type="number"
                min={2}
                max={settingsCap}
                value={editMaxMembers}
                onChange={(e) => setEditMaxMembers(e.target.value)}
                className="mt-1 min-h-[44px] font-mono"
                required
              />
              <p className="mt-1 text-fluid-xs text-muted-foreground">
                {KIND_LABEL[detail.kind] ?? detail.kind} teams are capped at {settingsCap}. Current members: {detail.memberCount}.
              </p>
            </div>
            {editError ? (
              <p role="alert" className="text-fluid-sm text-destructive">{editError}</p>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setEditOpen(false)} disabled={busy} className="min-h-[44px]">Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={busy} className="min-h-[44px]">Save settings</Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {/* ── Reject team modal ─────────────────────────────────────────────── */}
      {rejectOpen && selected ? (
        <Modal title={`Reject ${selected.name}`} onClose={() => !busy && setRejectOpen(false)}>
          <form onSubmit={rejectTeam} className="space-y-3">
            <div>
              <label htmlFor="reject-reason" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Reason (required)</label>
              <Input
                id="reject-reason"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Team name does not meet guidelines"
                required
                minLength={2}
                className="mt-1 min-h-[44px]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setRejectOpen(false)} disabled={busy} className="min-h-[44px]">Cancel</Button>
              <Button type="submit" variant="destructive" size="sm" loading={busy} disabled={rejectReason.trim().length < 2} className="min-h-[44px]">Reject team</Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {/* ── Transfer captaincy modal ──────────────────────────────────────── */}
      {transferOpen && detail ? (
        <Modal title="Transfer captaincy" onClose={() => !busy && setTransferOpen(false)}>
          <form onSubmit={transferCaptain} className="space-y-3">
            <div>
              <label htmlFor="transfer-target" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">New captain</label>
              <select
                id="transfer-target"
                value={transferTargetId}
                onChange={(e) => setTransferTargetId(e.target.value)}
                required
                className="mt-1 min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Select a member…</option>
                {detail.members
                  .filter((m) => m.role !== 'CAPTAIN')
                  .map((m) => (
                    <option key={m.playerId} value={m.playerId}>{m.username}</option>
                  ))}
              </select>
              <p className="mt-1 text-fluid-xs text-muted-foreground">
                The current captain becomes a regular member. This cannot be undone without transferring back.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setTransferOpen(false)} disabled={busy} className="min-h-[44px]">Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={busy} disabled={!transferTargetId} className="min-h-[44px]">Transfer</Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {/* ── Shared confirm modal (delete team / remove member / save as league) ── */}
      <ConfirmModal
        open={confirm !== null}
        title={confirm?.title ?? ''}
        description={confirmError ? confirmError : (confirm?.description ?? '')}
        confirmLabel={confirmBusy ? 'Working…' : (confirm?.confirmLabel ?? 'Confirm')}
        cancelLabel="Cancel"
        destructive={confirm?.destructive ?? false}
        busy={confirmBusy}
        onConfirm={() => {
          void (async () => {
            if (!confirm || confirmBusy) return;
            setConfirmBusy(true);
            setConfirmError(null);
            let ok = false;
            if (confirm.kind === 'delete-team' && confirm.teamId) {
              ok = await performDeleteTeam(confirm.teamId);
            } else if (confirm.kind === 'remove-member' && confirm.teamId && confirm.playerId) {
              ok = await performRemoveMember(confirm.teamId, confirm.playerId);
            } else if (confirm.kind === 'save-league' && confirm.teamId) {
              ok = await performSaveAsLeague(confirm.teamId);
            }
            setConfirmBusy(false);
            if (ok) {
              setConfirm(null);
              setConfirmError(null);
            } else {
              setConfirmError('The action failed. Please try again.');
            }
          })();
        }}
        onClose={() => {
          if (confirmBusy) return;
          setConfirm(null);
          setConfirmError(null);
        }}
      />
    </TenantLayout>
  );
}

// ─── Small local components ────────────────────────────────────────────────────

function isCaptainFallback(detail: TeamDetail | null, userId: string | undefined): boolean {
  if (!detail || !userId) return false;
  return detail.members.some((m) => m.playerId === userId && m.role === 'CAPTAIN');
}

function TeamAvatar({
  tag,
  crestUrl,
  primaryColor,
  secondaryColor,
  size = 'md',
}: {
  tag: string;
  crestUrl: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  size?: 'md' | 'lg';
}) {
  const dims = size === 'lg' ? 'h-12 w-12 text-base' : 'h-10 w-10 text-sm';
  const style: React.CSSProperties = {};
  if (primaryColor) style.backgroundColor = primaryColor;
  if (secondaryColor) style.color = secondaryColor;

  return (
    <span
      aria-hidden
      className={`flex ${dims} shrink-0 items-center justify-center overflow-hidden rounded-md bg-primary/15 font-semibold text-primary`}
      style={primaryColor ? style : undefined}
    >
      {crestUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={crestUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        tag
      )}
    </span>
  );
}

function Modal({
  title,
  onClose,
  icon,
  children,
}: {
  title: string;
  onClose: () => void;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-xl border border-border bg-background p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="flex items-center gap-2 text-fluid-lg font-semibold text-foreground">
            {icon}
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}
