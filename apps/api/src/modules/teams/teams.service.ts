import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import { assertNoCompetingConflict } from '../../shared/conflicts';
import type {
  AddTeamMemberInput,
  CreateTeamInput,
  CreateTeamJoinRequestInput,
  SaveTeamInput,
  TransferCaptainInput,
  UpdateTeamInput,
} from '@galena-xp/shared';

const PILOT_TENANT_ID = 'galena-xp-pilot';

/** Days a TOURNAMENT team lives before it expires unless saved/promoted. */
const TOURNAMENT_TTL_DAYS = 10;

/** Hard caps per team kind — enforced on create/update/add/join-decide. */
const MAX_MEMBERS_TOURNAMENT = 7;
const MAX_MEMBERS_LEAGUE = 12;

type Actor = { userId: string; role: string };

type MembershipRole = 'CAPTAIN' | 'VICE_CAPTAIN' | 'MEMBER';

@Injectable()
export class TeamsService {
  // ─── Role helpers ─────────────────────────────────────────────────────────

  private isAdmin(actor: Actor): boolean {
    return actor.role === 'admin' || actor.role === 'superadmin';
  }

  private isStaff(actor: Actor): boolean {
    return actor.role === 'attendant' || actor.role === 'admin' || actor.role === 'superadmin';
  }

  private async memberRole(teamId: string, playerId: string): Promise<MembershipRole | null> {
    const m = await prisma.teamMember.findFirst({
      where: { tenantId: PILOT_TENANT_ID, teamId, playerId },
      select: { role: true },
    });
    return (m?.role as MembershipRole | undefined) ?? null;
  }

  private async isCaptain(teamId: string, playerId: string): Promise<boolean> {
    return (await this.memberRole(teamId, playerId)) === 'CAPTAIN';
  }

  private async isCaptainOrVice(teamId: string, playerId: string): Promise<boolean> {
    const r = await this.memberRole(teamId, playerId);
    return r === 'CAPTAIN' || r === 'VICE_CAPTAIN';
  }

  // ─── Permission assertions ────────────────────────────────────────────────

  /** Captain, vice-captain, or admin+ — can manage roster + settings (not disband/transfer). */
  private async assertCanManage(actor: Actor, teamId: string) {
    const team = await this.requireTeam(teamId);
    if (this.isAdmin(actor)) return team;
    const r = await this.memberRole(teamId, actor.userId);
    if (r !== 'CAPTAIN' && r !== 'VICE_CAPTAIN') {
      throw new ForbiddenException('Only the team captain, vice-captain, or an admin can do this');
    }
    return team;
  }

  /** Captain or admin+ — can disband, transfer captaincy, save/promote. */
  private async assertCaptainOrAdmin(actor: Actor, teamId: string) {
    const team = await this.requireTeam(teamId);
    if (this.isAdmin(actor)) return team;
    if (!(await this.isCaptain(teamId, actor.userId))) {
      throw new ForbiddenException('Only the team captain or an admin can do this');
    }
    return team;
  }

  private async assertAdmin(actor: Actor) {
    if (!this.isAdmin(actor)) {
      throw new ForbiddenException('Only an admin or superadmin can do this');
    }
  }

  private async requireTeam(teamId: string) {
    const team = await prisma.team.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: teamId, deletedAt: null },
      select: {
        id: true,
        name: true,
        kind: true,
        status: true,
        approvalStatus: true,
        maxMembers: true,
        leagueId: true,
        expiresAt: true,
        creatorId: true,
      },
    });
    if (!team) throw new NotFoundException('Team not found');
    return team;
  }

  private maxMembersForKind(kind: string, override?: number | null): number {
    const cap = kind === 'LEAGUE' ? MAX_MEMBERS_LEAGUE : MAX_MEMBERS_TOURNAMENT;
    if (override == null) return cap;
    return Math.min(override, cap);
  }

  private async memberCount(teamId: string): Promise<number> {
    return prisma.teamMember.count({ where: { tenantId: PILOT_TENANT_ID, teamId } });
  }

  private async assertHasCapacity(teamId: string, kind: string, maxMembers: number | null) {
    const cap = this.maxMembersForKind(kind, maxMembers);
    const count = await this.memberCount(teamId);
    if (count >= cap) {
      throw new ConflictException(`Team is full (max ${cap} members for ${kind} teams)`);
    }
  }

  /**
   * Option B — per-competition rule. A player may be on multiple teams, but:
   *  - at most one team entered in a given tournament,
   *  - at most one team competing in a given league,
   *  - never both individually entered and team-entered in the same tournament.
   * Delegates to the shared conflict helper (single source of truth).
   */
  private async assertCompetitionEligibility(
    teamId: string,
    playerIds: string[],
    opts: { leagueId?: string | null; excludeTeamId?: string } = {},
  ) {
    await assertNoCompetingConflict(teamId, playerIds, opts);
  }

  // ─── Create ───────────────────────────────────────────────────────────────

  /** Bump the sort key so this team floats to the top of the list. */
  private async touchTeam(id: string) {
    try {
      await prisma.team.update({ where: { id }, data: { lastActivityAt: new Date() } });
    } catch {
      /* ignore — the row was deleted between the write and the touch */
    }
  }

  async create(actor: Actor, input: CreateTeamInput) {
    // Resolve the captain. Players create their own team (captain = self, and
    // they must be an active Player). Staff (attendant/admin/superadmin) must
    // supply `captainPlayerId` — a real active Player — because StaffUser rows
    // are not Player rows. This lets an attendant set up a team at the counter
    // for a walk-in while keeping the Player FK honest.
    const isPlayerActor = actor.role === 'player';

    let captainId: string;
    if (isPlayerActor) {
      if (input.captainPlayerId && input.captainPlayerId !== actor.userId) {
        throw new ForbiddenException('Players may only create a team with themselves as captain');
      }
      captainId = actor.userId;
    } else {
      if (!input.captainPlayerId) {
        throw new BadRequestException(
          'Staff creating a team must supply captainPlayerId (a real, active player)',
        );
      }
      captainId = input.captainPlayerId;
    }

    const captain = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: captainId, deletedAt: null },
      select: { id: true, status: true },
    });
    if (!captain || captain.status !== 'ACTIVE') {
      throw new ForbiddenException('Captain must be an active player account');
    }

    const kind = input.kind ?? 'TOURNAMENT';

    const clash = await prisma.team.findFirst({
      where: { tenantId: PILOT_TENANT_ID, name: input.name, deletedAt: null },
      select: { id: true },
    });
    if (clash) throw new ConflictException('Team name already taken');

    const now = new Date();
    const expiresAt = kind === 'TOURNAMENT'
      ? new Date(now.getTime() + TOURNAMENT_TTL_DAYS * 24 * 60 * 60 * 1000)
      : null;

    // Extra roster at create time: dedupe against the captain, validate every
    // id is an active Player, and enforce the kind's max-members cap before
    // writing anything.
    const extraIds = Array.from(new Set(input.initialMemberIds ?? [])).filter(
      (id) => id !== captainId,
    );
    const maxMembers = this.maxMembersForKind(kind);
    if (1 + extraIds.length > maxMembers) {
      throw new BadRequestException(
        `Team would have ${1 + extraIds.length} members, above the ${kind} cap of ${maxMembers}`,
      );
    }
    if (extraIds.length > 0) {
      const found = await prisma.player.findMany({
        where: { tenantId: PILOT_TENANT_ID, id: { in: extraIds }, deletedAt: null, status: 'ACTIVE' },
        select: { id: true },
      });
      const foundSet = new Set(found.map((p) => p.id));
      const missing = extraIds.filter((id) => !foundSet.has(id));
      if (missing.length > 0) {
        throw new BadRequestException(
          `Some initial members are not active players: ${missing.join(', ')}`,
        );
      }
    }

    // Admin-created LEAGUE teams are auto-approved (admin is the approver).
    // Everything else starts PENDING and must be approved by an admin+.
    const autoApproved = kind === 'LEAGUE' && this.isAdmin(actor);

    const team = await prisma.team.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        name: input.name,
        tag: input.tag.toUpperCase(),
        description: input.description ?? null,
        creatorId: captainId,
        status: 'ACTIVE',
        kind,
        approvalStatus: autoApproved ? 'APPROVED' : 'PENDING',
        approvedAt: autoApproved ? now : null,
        approvedBy: autoApproved ? actor.userId : null,
        expiresAt,
        maxMembers,
        members: {
          create: [
            { tenantId: PILOT_TENANT_ID, playerId: captainId, role: 'CAPTAIN' },
            ...extraIds.map((id) => ({ tenantId: PILOT_TENANT_ID, playerId: id, role: 'MEMBER' as const })),
          ],
        },
      },
      include: {
        creator: { select: { username: true } },
        league: { select: { id: true, name: true } },
        _count: { select: { members: true } },
      },
    });

    if (autoApproved) {
      await prisma.teamApprovalLog.create({
        data: {
          tenantId: PILOT_TENANT_ID,
          teamId: team.id,
          actorId: actor.userId,
          actorRole: actor.role,
          action: 'AUTO_APPROVED_ON_CREATE',
          reason: null,
        },
      });
    }

    return this.toPublic(team);
  }

  // ─── List ─────────────────────────────────────────────────────────────────

  async list(
    actor: Actor,
    filters: {
      mine?: boolean;
      kind?: 'TOURNAMENT' | 'LEAGUE';
      approvalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
      leagueId?: string;
    } = {},
  ) {
    const staff = this.isStaff(actor);

    const teams = await prisma.team.findMany({
      where: {
        tenantId: PILOT_TENANT_ID,
        deletedAt: null,
        ...(filters.mine ? { members: { some: { playerId: actor.userId } } } : {}),
        ...(filters.kind ? { kind: filters.kind } : {}),
        ...(filters.leagueId ? { leagueId: filters.leagueId } : {}),
        // Players only see APPROVED teams, plus their own teams (any status),
        // so they can see the pending state of their own creations. Staff see all.
        ...(staff
          ? filters.approvalStatus
            ? { approvalStatus: filters.approvalStatus }
            : {}
          : {
              OR: [
                { approvalStatus: 'APPROVED' },
                { members: { some: { playerId: actor.userId } } },
              ],
            }),
      },
      orderBy: [{ lastActivityAt: 'desc' }, { createdAt: 'desc' }],
      take: 200,
      include: {
        creator: { select: { username: true } },
        league: { select: { id: true, name: true } },
        _count: { select: { members: true } },
      },
    });
    // Resolve the caller's membership role per team (only when asking for "mine";
    // other list calls don't need it). One batch query — no per-team N+1.
    const roleByTeam = new Map<string, MembershipRole>();
    if (filters.mine && teams.length > 0) {
      const memberships = await prisma.teamMember.findMany({
        where: {
          tenantId: PILOT_TENANT_ID,
          playerId: actor.userId,
          teamId: { in: teams.map((t) => t.id) },
        },
        select: { teamId: true, role: true },
      });
      for (const m of memberships) {
        roleByTeam.set(m.teamId, m.role as MembershipRole);
      }
    }

    return teams.map((t) => this.toPublic(t, roleByTeam.get(t.id) ?? null));
  }

  // ─── Detail ───────────────────────────────────────────────────────────────

  async get(actor: Actor, id: string) {
    const team = await prisma.team.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id, deletedAt: null },
      include: {
        creator: { select: { username: true } },
        league: { select: { id: true, name: true } },
        members: {
          include: { player: { select: { username: true } } },
          orderBy: { joinedAt: 'asc' },
        },
        joinRequests: {
          where: { status: 'PENDING' },
          include: { player: { select: { username: true } } },
          orderBy: { createdAt: 'desc' },
        },
        approvalLogs: {
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
        _count: { select: { members: true } },
      },
    });
    if (!team) throw new NotFoundException('Team not found');

    const role = await this.memberRole(id, actor.userId);
    const isCaptain = role === 'CAPTAIN';
    const isViceCaptain = role === 'VICE_CAPTAIN';
    const canManage = isCaptain || isViceCaptain || this.isAdmin(actor);
    const canSeeRequests = canManage;

    return {
      ...this.toPublic(team),
      members: team.members.map((m) => ({
        id: m.id,
        playerId: m.playerId,
        username: m.player.username,
        role: m.role,
        joinedAt: m.joinedAt,
      })),
      joinRequests: canSeeRequests
        ? team.joinRequests.map((r) => ({
            id: r.id,
            playerId: r.playerId,
            username: r.player.username,
            message: r.message,
            status: r.status,
            createdAt: r.createdAt,
          }))
        : [],
      approvalLogs: this.isAdmin(actor)
        ? team.approvalLogs.map((l) => ({
            id: l.id,
            actorId: l.actorId,
            actorRole: l.actorRole,
            action: l.action,
            reason: l.reason,
            createdAt: l.createdAt,
          }))
        : [],
      viewer: {
        isMember: role != null,
        isCaptain,
        isViceCaptain,
        canManage,
        canApprove: this.isAdmin(actor),
        canSave: isCaptain || this.isAdmin(actor),
        canTransferCaptain: isCaptain || this.isAdmin(actor),
        canDisband: isCaptain || this.isAdmin(actor),
      },
    };
  }

  /**
   * Proactive eligibility check for the Add-player / join-request UI: for each
   * candidate player, returns whether they can join this team without
   * competing in two teams in the same tournament or league.
   */
  async playerEligibility(teamId: string, playerIds: string[]) {
    const team = await this.requireTeam(teamId);
    const result: Array<{
      playerId: string;
      eligible: boolean;
      reason?: string;
      conflict?: unknown;
    }> = [];
    for (const playerId of playerIds) {
      try {
        await assertNoCompetingConflict(teamId, [playerId], {
          leagueId: team.kind === 'LEAGUE' ? team.leagueId ?? null : null,
          excludeTeamId: teamId,
        });
        result.push({ playerId, eligible: true });
      } catch (e: unknown) {
        const resp = e as { getResponse?: () => unknown };
        const body = resp.getResponse
          ? (resp.getResponse() as { message?: string; conflict?: unknown })
          : null;
        result.push({
          playerId,
          eligible: false,
          reason: body?.message ?? 'Conflicting competition',
          conflict: body?.conflict,
        });
      }
    }
    return result;
  }

  // ─── Update (name, tag, description, team settings) ───────────────────────

  async update(actor: Actor, id: string, input: UpdateTeamInput) {
    const team = await this.assertCanManage(actor, id);

    if (input.name) {
      const clash = await prisma.team.findFirst({
        where: { tenantId: PILOT_TENANT_ID, name: input.name, id: { not: id }, deletedAt: null },
        select: { id: true },
      });
      if (clash) throw new ConflictException('Team name already taken');
    }

    if (input.maxMembers !== undefined) {
      const cap = this.maxMembersForKind(team.kind, input.maxMembers);
      if (input.maxMembers > cap) {
        throw new BadRequestException(
          `maxMembers for ${team.kind} teams is capped at ${cap}`,
        );
      }
      const count = await this.memberCount(id);
      if (input.maxMembers < count) {
        throw new BadRequestException(
          `Cannot set maxMembers (${input.maxMembers}) below current member count (${count})`,
        );
      }
    }

    return prisma.team.update({
      where: { id },
      data: {
        lastActivityAt: new Date(),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.tag !== undefined ? { tag: input.tag.toUpperCase() } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.primaryColor !== undefined ? { primaryColor: input.primaryColor } : {}),
        ...(input.secondaryColor !== undefined ? { secondaryColor: input.secondaryColor } : {}),
        ...(input.crestUrl !== undefined ? { crestUrl: input.crestUrl } : {}),
        ...(input.maxMembers !== undefined ? { maxMembers: input.maxMembers } : {}),
        ...(input.homeStationId !== undefined ? { homeStationId: input.homeStationId } : {}),
      },
      include: {
        creator: { select: { username: true } },
        league: { select: { id: true, name: true } },
        _count: { select: { members: true } },
      },
    });
  }

  // ─── Disband (soft delete) ────────────────────────────────────────────────

  async disband(actor: Actor, id: string) {
    await this.assertCaptainOrAdmin(actor, id);
    await prisma.team.update({
      where: { id },
      data: { status: 'DISBANDED', deletedAt: new Date(), lastActivityAt: new Date() },
    });
    return { ok: true };
  }

  // ─── Approval (admin+) ────────────────────────────────────────────────────

  async approve(actor: Actor, id: string) {
    await this.assertAdmin(actor);
    const team = await this.requireTeam(id);
    if (team.approvalStatus === 'APPROVED') {
      return this.toPublic(await this.fetchPublic(id));
    }
    if (team.status !== 'ACTIVE') {
      throw new BadRequestException('Cannot approve a non-active team');
    }
    await prisma.$transaction(async (tx) => {
      await tx.team.update({
        where: { id },
        data: { approvalStatus: 'APPROVED', approvedAt: new Date(), approvedBy: actor.userId, rejectionReason: null, lastActivityAt: new Date() },
      });
      await tx.teamApprovalLog.create({
        data: {
          tenantId: PILOT_TENANT_ID,
          teamId: id,
          actorId: actor.userId,
          actorRole: actor.role,
          action: 'APPROVED',
          reason: null,
        },
      });
    });
    return this.toPublic(await this.fetchPublic(id));
  }

  async reject(actor: Actor, id: string, reason: string) {
    await this.assertAdmin(actor);
    const team = await this.requireTeam(id);
    if (team.approvalStatus === 'REJECTED') {
      return this.toPublic(await this.fetchPublic(id));
    }
    await prisma.$transaction(async (tx) => {
      await tx.team.update({
        where: { id },
        data: { approvalStatus: 'REJECTED', rejectionReason: reason, approvedAt: null, approvedBy: null, lastActivityAt: new Date() },
      });
      await tx.teamApprovalLog.create({
        data: {
          tenantId: PILOT_TENANT_ID,
          teamId: id,
          actorId: actor.userId,
          actorRole: actor.role,
          action: 'REJECTED',
          reason,
        },
      });
    });
    return this.toPublic(await this.fetchPublic(id));
  }

  private async fetchPublic(id: string) {
    const team = await prisma.team.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id, deletedAt: null },
      include: {
        creator: { select: { username: true } },
        league: { select: { id: true, name: true } },
        _count: { select: { members: true } },
      },
    });
    if (!team) throw new NotFoundException('Team not found');
    return team;
  }

  // ─── Save (promote TOURNAMENT → LEAGUE, one-way) ──────────────────────────

  async save(actor: Actor, id: string, input: SaveTeamInput) {
    const team = await this.assertCaptainOrAdmin(actor, id);

    if (team.kind === 'LEAGUE') {
      throw new BadRequestException('Team is already a league team');
    }
    if (team.approvalStatus !== 'APPROVED') {
      throw new BadRequestException('Only an approved team can be saved as a league team');
    }
    if (team.status !== 'ACTIVE') {
      throw new BadRequestException('Only an active team can be saved as a league team');
    }
    const count = await this.memberCount(id);
    if (count < 2) {
      throw new BadRequestException('A league team needs at least 2 members');
    }
    if (count > MAX_MEMBERS_LEAGUE) {
      throw new BadRequestException(`A league team can have at most ${MAX_MEMBERS_LEAGUE} members`);
    }

    if (input.leagueId) {
      const league = await prisma.league.findFirst({
        where: { tenantId: PILOT_TENANT_ID, id: input.leagueId, deletedAt: null },
        select: { id: true, status: true },
      });
      if (!league) throw new NotFoundException('League not found');
      if (league.status !== 'draft') {
        throw new BadRequestException('Teams can only be attached to a league in draft status');
      }
    }

    // One-league-team-per-player: every current member must not already be on
    // another LEAGUE team (excluding this one).
    const members = await prisma.teamMember.findMany({
      where: { tenantId: PILOT_TENANT_ID, teamId: id },
      select: { playerId: true },
    });
    await this.assertCompetitionEligibility(
      id,
      members.map((m) => m.playerId),
      { leagueId: input.leagueId ?? null, excludeTeamId: id },
    );

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.team.update({
        where: { id },
        data: {
          kind: 'LEAGUE',
          expiresAt: null,
          savedAt: now,
          maxMembers: Math.max(team.maxMembers, this.maxMembersForKind('LEAGUE')),
          lastActivityAt: new Date(),
          ...(input.leagueId ? { leagueId: input.leagueId } : {}),
        },
      });
      await tx.teamApprovalLog.create({
        data: {
          tenantId: PILOT_TENANT_ID,
          teamId: id,
          actorId: actor.userId,
          actorRole: actor.role,
          action: 'SAVED_AS_LEAGUE',
          reason: null,
        },
      });
    });

    return this.toPublic(await this.fetchPublic(id));
  }

  // ─── Transfer captaincy (captain or admin+) ───────────────────────────────

  async transferCaptain(actor: Actor, id: string, input: TransferCaptainInput) {
    await this.assertCaptainOrAdmin(actor, id);
    const target = await prisma.teamMember.findFirst({
      where: { tenantId: PILOT_TENANT_ID, teamId: id, playerId: input.playerId },
      select: { id: true, role: true },
    });
    if (!target) throw new NotFoundException('Target player is not a member of this team');
    if (target.role === 'CAPTAIN') return { ok: true };

    const currentCaptain = await prisma.teamMember.findFirst({
      where: { tenantId: PILOT_TENANT_ID, teamId: id, role: 'CAPTAIN' },
      select: { id: true, playerId: true },
    });

    await prisma.$transaction(async (tx) => {
      if (currentCaptain) {
        await tx.teamMember.update({
          where: { id: currentCaptain.id },
          data: { role: 'MEMBER' },
        });
      }
      await tx.teamMember.update({
        where: { id: target.id },
        data: { role: 'CAPTAIN' },
      });
      await tx.team.update({
        where: { id },
        data: { creatorId: input.playerId, lastActivityAt: new Date() },
      });
    });

    return { ok: true };
  }

  // ─── Vice-captain assignment ──────────────────────────────────────────────

  async setViceCaptain(actor: Actor, teamId: string, playerId: string) {
    await this.assertCanManage(actor, teamId);
    const target = await prisma.teamMember.findFirst({
      where: { tenantId: PILOT_TENANT_ID, teamId, playerId },
      select: { id: true, role: true },
    });
    if (!target) throw new NotFoundException('Target player is not a member of this team');
    if (target.role === 'CAPTAIN') throw new BadRequestException('The captain cannot be the vice-captain');

    await prisma.$transaction(async (tx) => {
      // Only one vice-captain per team: demote any existing one first.
      await tx.teamMember.updateMany({
        where: { tenantId: PILOT_TENANT_ID, teamId, role: 'VICE_CAPTAIN' },
        data: { role: 'MEMBER' },
      });
      await tx.teamMember.update({
        where: { id: target.id },
        data: { role: 'VICE_CAPTAIN' },
      });
      await tx.team.update({
        where: { id: teamId },
        data: { lastActivityAt: new Date() },
      });
    });
    return { ok: true };
  }

  async clearViceCaptain(actor: Actor, teamId: string, playerId: string) {
    await this.assertCanManage(actor, teamId);
    const target = await prisma.teamMember.findFirst({
      where: { tenantId: PILOT_TENANT_ID, teamId, playerId },
      select: { id: true, role: true },
    });
    if (!target) throw new NotFoundException('Target player is not a member of this team');
    if (target.role !== 'VICE_CAPTAIN') return { ok: true };
    await prisma.teamMember.update({ where: { id: target.id }, data: { role: 'MEMBER' } });
    await this.touchTeam(teamId);
    return { ok: true };
  }

  // ─── Join requests ────────────────────────────────────────────────────────

  async requestJoin(actor: Actor, teamId: string, input: CreateTeamJoinRequestInput) {
    // Only players can request to join a team. Staff accounts are not Player
    // rows — a TeamJoinRequest.playerId FK to Player would fail with a 500.
    if (actor.role !== 'player') {
      throw new ForbiddenException('Only players can request to join a team');
    }

    const team = await prisma.team.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: teamId, status: 'ACTIVE', deletedAt: null },
      select: { id: true, kind: true, approvalStatus: true, maxMembers: true, leagueId: true },
    });
    if (!team) throw new NotFoundException('Team not found');

    const alreadyMember = await prisma.teamMember.findFirst({
      where: { tenantId: PILOT_TENANT_ID, teamId, playerId: actor.userId },
      select: { id: true },
    });
    if (alreadyMember) throw new ConflictException('Already a member of this team');

    const pending = await prisma.teamJoinRequest.findFirst({
      where: { tenantId: PILOT_TENANT_ID, teamId, playerId: actor.userId, status: 'PENDING' },
      select: { id: true },
    });
    if (pending) throw new ConflictException('A join request is already pending');

    await this.assertHasCapacity(teamId, team.kind, team.maxMembers);

    await this.assertCompetitionEligibility(teamId, [actor.userId], {
      leagueId: team.kind === 'LEAGUE' ? (team as { leagueId?: string | null }).leagueId ?? null : null,
      excludeTeamId: teamId,
    });

    try {
      const req = await prisma.teamJoinRequest.create({
        data: {
          tenantId: PILOT_TENANT_ID,
          teamId,
          playerId: actor.userId,
          message: input.message ?? null,
        },
      });
      await this.touchTeam(teamId);
      return req;
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? (err as { code?: string }).code
          : undefined;
      // P2002 — race: two concurrent requests both passed the pending check
      // and one hit a unique constraint. Map to 409.
      if (code === 'P2002') {
        throw new ConflictException('A join request is already pending');
      }
      // P2003 — FK violation on playerId: the actor is not a real Player row
      // (should be blocked by the role guard above, but guard defensively so
      // a future auth change can't turn this back into a 500).
      if (code === 'P2003') {
        throw new ForbiddenException('Only players can request to join a team');
      }
      throw err;
    }
  }

  async listJoinRequests(actor: Actor, teamId: string) {
    await this.assertCanManage(actor, teamId);
    return prisma.teamJoinRequest.findMany({
      where: { tenantId: PILOT_TENANT_ID, teamId, status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
      include: { player: { select: { username: true } } },
    });
  }

  async decideRequest(actor: Actor, teamId: string, requestId: string, approve: boolean) {
    await this.assertCanManage(actor, teamId);
    const req = await prisma.teamJoinRequest.findFirst({
      where: { tenantId: PILOT_TENANT_ID, teamId, id: requestId, status: 'PENDING' },
    });
    if (!req) throw new NotFoundException('Join request not found');

    if (approve) {
      const team = await this.requireTeam(teamId);
      await this.assertHasCapacity(teamId, team.kind, team.maxMembers);
      await this.assertCompetitionEligibility(teamId, [req.playerId], {
        leagueId: team.kind === 'LEAGUE' ? team.leagueId ?? null : null,
        excludeTeamId: teamId,
      });
      await prisma.$transaction(async (tx) => {
        await tx.teamMember.upsert({
          where: { teamId_playerId: { teamId, playerId: req.playerId } },
          update: {},
          create: { tenantId: PILOT_TENANT_ID, teamId, playerId: req.playerId, role: 'MEMBER' },
        });
        await tx.teamJoinRequest.update({
          where: { id: requestId },
          data: { status: 'APPROVED', decidedAt: new Date(), decidedBy: actor.userId },
        });
        await tx.team.update({
          where: { id: teamId },
          data: { lastActivityAt: new Date() },
        });
      });
    } else {
      await prisma.teamJoinRequest.update({
        where: { id: requestId },
        data: { status: 'REJECTED', decidedAt: new Date(), decidedBy: actor.userId },
      });
      await this.touchTeam(teamId);
    }
    return { ok: true };
  }

  // ─── Direct member add/remove (captain/vice/admin) ────────────────────────

  async addMember(actor: Actor, teamId: string, input: AddTeamMemberInput) {
    const team = await this.assertCanManage(actor, teamId);

    const player = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: input.playerId, deletedAt: null, status: 'ACTIVE' },
      select: { id: true },
    });
    if (!player) throw new NotFoundException('Active player not found');

    await this.assertHasCapacity(teamId, team.kind, team.maxMembers);
    await this.assertCompetitionEligibility(teamId, [input.playerId], {
      leagueId: team.kind === 'LEAGUE' ? team.leagueId ?? null : null,
      excludeTeamId: teamId,
    });

    await prisma.teamMember.upsert({
      where: { teamId_playerId: { teamId, playerId: input.playerId } },
      update: {},
      create: { tenantId: PILOT_TENANT_ID, teamId, playerId: input.playerId, role: 'MEMBER' },
    });
    await this.touchTeam(teamId);
    return { ok: true };
  }

  async removeMember(actor: Actor, teamId: string, playerId: string) {
    const self = actor.userId === playerId;
    if (!self) await this.assertCanManage(actor, teamId);

    const member = await prisma.teamMember.findFirst({
      where: { tenantId: PILOT_TENANT_ID, teamId, playerId },
      select: { id: true, role: true },
    });
    if (!member) throw new NotFoundException('Member not found');

    if (member.role === 'CAPTAIN' && !self) {
      throw new ForbiddenException('Cannot remove the captain — transfer captaincy or disband the team instead');
    }
    if (member.role === 'CAPTAIN' && self) {
      // Captain leaving: auto-transfer to the first remaining VICE_CAPTAIN, or
      // the earliest-joined member; if none remain, disband is required.
      const successor = await prisma.teamMember.findFirst({
        where: { tenantId: PILOT_TENANT_ID, teamId, playerId: { not: playerId } },
        orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
        select: { id: true, playerId: true },
      });
      if (!successor) {
        throw new BadRequestException('The last member cannot leave — disband the team instead');
      }
      await prisma.$transaction(async (tx) => {
        await tx.teamMember.delete({ where: { id: member.id } });
        await tx.teamMember.update({ where: { id: successor.id }, data: { role: 'CAPTAIN' } });
        await tx.team.update({ where: { id: teamId }, data: { creatorId: successor.playerId, lastActivityAt: new Date() } });
      });
      return { ok: true };
    }

    await prisma.teamMember.delete({ where: { id: member.id } });
    await this.touchTeam(teamId);
    return { ok: true };
  }

  // ─── Public shape ─────────────────────────────────────────────────────────

  private toPublic(
    t: {
      id: string;
      name: string;
      tag: string;
      description: string | null;
      creatorId: string;
      status: string;
      kind: string;
      approvalStatus: string;
      approvedAt: Date | null;
      approvedBy: string | null;
      rejectionReason: string | null;
      expiresAt: Date | null;
      savedAt: Date | null;
      leagueId: string | null;
      primaryColor: string | null;
      secondaryColor: string | null;
      crestUrl: string | null;
      maxMembers: number;
      homeStationId: string | null;
      createdAt: Date;
      creator?: { username: string } | null;
      league?: { id: string; name: string } | null;
      _count?: { members: number };
    },
    viewerRole: MembershipRole | null = null,
  ) {
    return {
      id: t.id,
      name: t.name,
      tag: t.tag,
      description: t.description,
      creatorId: t.creatorId,
      creatorUsername: t.creator?.username ?? null,
      status: t.status,
      kind: t.kind,
      approvalStatus: t.approvalStatus,
      approvedAt: t.approvedAt,
      approvedBy: t.approvedBy,
      rejectionReason: t.rejectionReason,
      expiresAt: t.expiresAt,
      savedAt: t.savedAt,
      leagueId: t.leagueId,
      league: t.league ?? null,
      primaryColor: t.primaryColor,
      secondaryColor: t.secondaryColor,
      crestUrl: t.crestUrl,
      maxMembers: t.maxMembers,
      homeStationId: t.homeStationId,
      memberCount: t._count?.members ?? 0,
      viewerRole,
      createdAt: t.createdAt,
    };
  }
}
