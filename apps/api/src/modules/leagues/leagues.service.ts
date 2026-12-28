import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import type {
  AttachLeagueTeamInput,
  CreateLeagueInput,
  GenerateFixturesInput,
  RecordFixtureResultInput,
  UpdateFixtureInput,
  UpdateLeagueInput,
} from '@galena-xp/shared';
import type { EventBusPort } from '../../shared/ports/event-bus.port';
import { leagueEvents } from './leagues.events';
import { computeStandings, type TeamSeed } from './standings';
import { planSchedule, type RoundRobinTeam } from './round-robin';

const PILOT_TENANT_ID = 'galena-xp-pilot';

type Actor = { userId: string; role: string };

@Injectable()
export class LeaguesService {
  constructor(@Inject('EventBusPort') private readonly bus: EventBusPort) {}

  private isAdmin(actor: Actor): boolean {
    return actor.role === 'admin' || actor.role === 'superadmin';
  }

  private isStaff(actor: Actor): boolean {
    return actor.role === 'attendant' || actor.role === 'admin' || actor.role === 'superadmin';
  }

  private assertAdmin(actor: Actor): void {
    if (!this.isAdmin(actor)) throw new ForbiddenException('Only an admin or superadmin can do this');
  }

  private assertStaff(actor: Actor): void {
    if (!this.isStaff(actor)) throw new ForbiddenException('Only staff can do this');
  }

  // ─── Leagues CRUD ─────────────────────────────────────────────────────────

  async create(actor: Actor, input: CreateLeagueInput) {
    this.assertAdmin(actor);
    if (input.endDate <= input.startDate) {
      throw new BadRequestException('endDate must be after startDate');
    }
    const clash = await prisma.league.findFirst({
      where: { tenantId: PILOT_TENANT_ID, name: input.name, deletedAt: null },
      select: { id: true },
    });
    if (clash) throw new ConflictException('League name already taken');

    const league = await prisma.league.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        name: input.name,
        season: input.season ?? null,
        matchDays: input.matchDays ?? [1, 3, 5, 6, 7],
        startDate: input.startDate,
        endDate: input.endDate,
        pointsWin: input.pointsWin ?? 3,
        pointsDraw: input.pointsDraw ?? 1,
        pointsLoss: input.pointsLoss ?? 0,
        tieBreakers: input.tieBreakers ?? ['GD', 'GF', 'H2H', 'NAME'],
        status: 'draft',
      },
      include: { teams: { select: { id: true, name: true, tag: true, primaryColor: true, secondaryColor: true } } },
    });

    await leagueEvents.created(this.bus, { leagueId: league.id, name: league.name });
    return this.toLeaguePublic(league);
  }

  async list() {
    const leagues = await prisma.league.findMany({
      where: { tenantId: PILOT_TENANT_ID, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { teams: { select: { id: true, name: true, tag: true, primaryColor: true, secondaryColor: true } } },
    });
    return leagues.map((l) => this.toLeaguePublic(l));
  }

  async get(id: string) {
    const league = await prisma.league.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id, deletedAt: null },
      include: { teams: { select: { id: true, name: true, tag: true, primaryColor: true, secondaryColor: true } } },
    });
    if (!league) throw new NotFoundException('League not found');
    return this.toLeaguePublic(league);
  }

  async update(actor: Actor, id: string, input: UpdateLeagueInput) {
    this.assertAdmin(actor);
    const league = await prisma.league.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id, deletedAt: null },
      select: { id: true, startDate: true, endDate: true, status: true },
    });
    if (!league) throw new NotFoundException('League not found');

    const nextStart = input.startDate ?? league.startDate;
    const nextEnd = input.endDate ?? league.endDate;
    if (nextEnd <= nextStart) throw new BadRequestException('endDate must be after startDate');

    if (input.name) {
      const clash = await prisma.league.findFirst({
        where: { tenantId: PILOT_TENANT_ID, name: input.name, id: { not: id }, deletedAt: null },
        select: { id: true },
      });
      if (clash) throw new ConflictException('League name already taken');
    }

    const updated = await prisma.league.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.season !== undefined ? { season: input.season } : {}),
        ...(input.matchDays !== undefined ? { matchDays: input.matchDays } : {}),
        ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
        ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
        ...(input.pointsWin !== undefined ? { pointsWin: input.pointsWin } : {}),
        ...(input.pointsDraw !== undefined ? { pointsDraw: input.pointsDraw } : {}),
        ...(input.pointsLoss !== undefined ? { pointsLoss: input.pointsLoss } : {}),
        ...(input.tieBreakers !== undefined ? { tieBreakers: input.tieBreakers } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
      include: { teams: { select: { id: true, name: true, tag: true, primaryColor: true, secondaryColor: true } } },
    });
    await leagueEvents.updated(this.bus, { leagueId: id });
    return this.toLeaguePublic(updated);
  }

  // ─── Attach / detach teams ────────────────────────────────────────────────

  async attachTeam(actor: Actor, leagueId: string, input: AttachLeagueTeamInput) {
    this.assertAdmin(actor);
    const league = await prisma.league.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: leagueId, deletedAt: null },
      select: { id: true, status: true },
    });
    if (!league) throw new NotFoundException('League not found');
    if (league.status !== 'draft') {
      throw new BadRequestException('Teams can only be attached to a league in draft status');
    }

    const team = await prisma.team.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: input.teamId, deletedAt: null },
      select: { id: true, kind: true, approvalStatus: true, leagueId: true, _count: { select: { members: true } } },
    });
    if (!team) throw new NotFoundException('Team not found');
    if (team.kind !== 'LEAGUE') throw new BadRequestException('Only LEAGUE teams can join a league');
    if (team.approvalStatus !== 'APPROVED') throw new BadRequestException('Team must be APPROVED before joining a league');
    if (team.leagueId && team.leagueId !== leagueId) throw new ConflictException('Team is already in another league');
    if (team._count.members < 2) throw new BadRequestException('A league team needs at least 2 members');

    // Per-league rule (Option B): no member of this team may already be
    // competing in this same league with another team.
    const members = await prisma.teamMember.findMany({
      where: { tenantId: PILOT_TENANT_ID, teamId: team.id },
      select: { playerId: true },
    });
    if (members.length > 0) {
      // Temporarily view the league as the team's target league — check other
      // teams already attached to it.
      const clash = await prisma.team.findFirst({
        where: {
          tenantId: PILOT_TENANT_ID,
          leagueId,
          id: { not: team.id },
          deletedAt: null,
          members: { some: { playerId: { in: members.map((m) => m.playerId) } } },
        },
        select: {
          id: true,
          name: true,
          members: {
            where: { playerId: { in: members.map((m) => m.playerId) } },
            include: { player: { select: { id: true, username: true } } },
            take: 1,
          },
        },
      });
      if (clash && clash.members[0]) {
        const m = clash.members[0];
        throw new ConflictException({
          code: 'COMPETING_TEAM_CONFLICT',
          message: `Player "${m.player.username}" is already competing in this league with team "${clash.name}". A player cannot compete for two teams in the same league.`,
          conflict: {
            playerId: m.playerId,
            username: m.player.username,
            teamId: clash.id,
            teamName: clash.name,
            leagueId,
            leagueName: (await prisma.league.findFirst({ where: { id: leagueId }, select: { name: true } }))?.name,
          },
        });
      }
    }

    await prisma.team.update({ where: { id: team.id }, data: { leagueId } });
    return { ok: true };
  }

  async detachTeam(actor: Actor, leagueId: string, teamId: string) {
    this.assertAdmin(actor);
    const team = await prisma.team.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: teamId, leagueId, deletedAt: null },
      select: { id: true },
    });
    if (!team) throw new NotFoundException('Team is not in this league');

    const played = await prisma.fixture.count({
      where: { tenantId: PILOT_TENANT_ID, leagueId, status: 'played', OR: [{ homeTeamId: teamId }, { awayTeamId: teamId }] },
    });
    if (played > 0) {
      throw new ConflictException('Cannot detach a team that has already played fixtures in this league');
    }
    // Cancel any scheduled fixtures involving this team.
    await prisma.fixture.updateMany({
      where: { tenantId: PILOT_TENANT_ID, leagueId, status: { in: ['scheduled', 'postponed'] }, OR: [{ homeTeamId: teamId }, { awayTeamId: teamId }] },
      data: { status: 'cancelled' },
    });
    await prisma.team.update({ where: { id: teamId }, data: { leagueId: null } });
    return { ok: true };
  }

  // ─── Fixture generation (round-robin) ─────────────────────────────────────

  async generateFixtures(actor: Actor, leagueId: string, input: GenerateFixturesInput) {
    this.assertAdmin(actor);

    const league = await prisma.league.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: leagueId, deletedAt: null },
      include: {
        teams: { where: { deletedAt: null, approvalStatus: 'APPROVED' }, select: { id: true, name: true } },
      },
    });
    if (!league) throw new NotFoundException('League not found');
    if (league.teams.length < 2) throw new BadRequestException('At least 2 approved teams are required to generate fixtures');

    const keepPlayed = input.keepPlayed ?? true;

    // Count/cancel unplayed fixtures (unless the caller explicitly opted out).
    let cancelled = 0;
    let kept = 0;
    const existing = await prisma.fixture.findMany({
      where: { tenantId: PILOT_TENANT_ID, leagueId },
      select: { id: true, status: true, homeTeamId: true, awayTeamId: true },
    });
    const playedPairs = new Set<string>();
    const unplayedIds: string[] = [];
    for (const f of existing) {
      if (f.status === 'played') {
        playedPairs.add(`${f.homeTeamId}:${f.awayTeamId}`);
        if (keepPlayed) kept += 1;
      } else if (f.status !== 'cancelled') {
        unplayedIds.push(f.id);
      }
    }
    if (unplayedIds.length > 0) {
      const res = await prisma.fixture.updateMany({
        where: { tenantId: PILOT_TENANT_ID, id: { in: unplayedIds } },
        data: { status: 'cancelled' },
      });
      cancelled = res.count;
    }

    // Plan the schedule.
    const seeds: RoundRobinTeam[] = league.teams.map((t) => ({ id: t.id, name: t.name }));
    let planned;
    try {
      planned = planSchedule({
        leagueId,
        teams: seeds,
        startDate: league.startDate,
        endDate: league.endDate,
        matchDays: league.matchDays,
      });
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === 'WINDOW_TOO_SMALL') throw new BadRequestException((e as Error).message);
      throw e;
    }

    // Skip pairs already played this season — results are immutable.
    const toCreate = planned.filter((p) => !playedPairs.has(`${p.homeTeamId}:${p.awayTeamId}`));

    let created = 0;
    if (toCreate.length > 0) {
      // createMany does not return count in all Prisma versions when skipDuplicates is off,
      // but it does on Postgres. Use individual creates inside a transaction to be precise
      // and to respect the unique (leagueId, home, away, scheduledAt) constraint.
      await prisma.$transaction(async (tx) => {
        for (const p of toCreate) {
          try {
            await tx.fixture.create({
              data: {
                tenantId: PILOT_TENANT_ID,
                leagueId: p.leagueId,
                homeTeamId: p.homeTeamId,
                awayTeamId: p.awayTeamId,
                scheduledAt: p.scheduledAt,
                status: 'scheduled',
                roundIndex: p.round,
              },
            });
            created += 1;
          } catch {
            // Unique constraint collision (same pairing + time) — skip, do not fail the batch.
          }
        }
      });
    }

    await leagueEvents.fixtureGenerated(this.bus, { leagueId, created, cancelled, kept });
    return { kept, cancelled, created };
  }

  // ─── Fixtures read ────────────────────────────────────────────────────────

  async listFixtures(leagueId: string, status?: string) {
    const league = await prisma.league.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: leagueId, deletedAt: null },
      select: { id: true },
    });
    if (!league) throw new NotFoundException('League not found');

    const fixtures = await prisma.fixture.findMany({
      where: {
        tenantId: PILOT_TENANT_ID,
        leagueId,
        ...(status ? { status } : {}),
      },
      orderBy: { scheduledAt: 'asc' },
      include: {
        homeTeam: { select: { id: true, name: true, tag: true, primaryColor: true, secondaryColor: true } },
        awayTeam: { select: { id: true, name: true, tag: true, primaryColor: true, secondaryColor: true } },
      },
    });
    return fixtures.map((f) => this.toFixturePublic(f));
  }

  async updateFixture(actor: Actor, fixtureId: string, input: UpdateFixtureInput) {
    this.assertAdmin(actor);
    const fixture = await prisma.fixture.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: fixtureId },
      select: { id: true, leagueId: true, status: true, homeTeamId: true, awayTeamId: true, scheduledAt: true },
    });
    if (!fixture) throw new NotFoundException('Fixture not found');
    if (fixture.status === 'played') throw new ConflictException('Played fixtures cannot be modified');

    const data: Record<string, unknown> = {};
    if (input.scheduledAt !== undefined) data.scheduledAt = input.scheduledAt;
    if (input.status !== undefined) data.status = input.status;
    if (input.swapHomeAway) {
      data.homeTeamId = fixture.awayTeamId;
      data.awayTeamId = fixture.homeTeamId;
    }
    if (Object.keys(data).length === 0) return { ok: true };

    try {
      await prisma.fixture.update({ where: { id: fixtureId }, data });
    } catch {
      throw new ConflictException('That reschedule clashes with another fixture (same pairing + time)');
    }
    await leagueEvents.fixtureUpdated(this.bus, {
      fixtureId,
      leagueId: fixture.leagueId,
      status: input.status ?? fixture.status,
    });
    return { ok: true };
  }

  // ─── Record result (attendant+, idempotent) ───────────────────────────────

  async recordFixtureResult(actor: Actor, fixtureId: string, input: RecordFixtureResultInput) {
    this.assertStaff(actor);
    const fixture = await prisma.fixture.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: fixtureId },
      select: {
        id: true,
        leagueId: true,
        status: true,
        homeTeamId: true,
        awayTeamId: true,
        idempotencyKey: true,
        homeScore: true,
        awayScore: true,
      },
    });
    if (!fixture) throw new NotFoundException('Fixture not found');

    // Idempotent replay: same key → return the already-recorded result.
    if (fixture.idempotencyKey === input.idempotencyKey) {
      return this.toFixturePublic(await this.fetchFixture(fixtureId));
    }

    if (fixture.status === 'played') {
      throw new ConflictException('This fixture already has a recorded result');
    }
    if (fixture.status === 'cancelled') {
      throw new ConflictException('Cannot record a result for a cancelled fixture');
    }

    await prisma.fixture.update({
      where: { id: fixtureId },
      data: {
        status: 'played',
        homeScore: input.homeScore,
        awayScore: input.awayScore,
        playedAt: new Date(),
        recordedBy: actor.userId,
        idempotencyKey: input.idempotencyKey,
      },
    });

    await leagueEvents.fixtureResultRecorded(this.bus, {
      fixtureId,
      leagueId: fixture.leagueId,
      homeTeamId: fixture.homeTeamId,
      awayTeamId: fixture.awayTeamId,
      homeScore: input.homeScore,
      awayScore: input.awayScore,
    });

    return this.toFixturePublic(await this.fetchFixture(fixtureId));
  }

  /**
   * Correct a played fixture's score (attendant+). Re-derives nothing — the
   * standings compute on read from homeScore/awayScore. Writes a MatchAuditLog
   * style row? No — league fixtures use the Fixture table; we only update the
   * scores + updatedAt (no audit table for fixtures yet). Idempotent.
   */
  async correctFixtureResult(
    actor: Actor,
    fixtureId: string,
    input: { homeScore: number; awayScore: number; reason?: string },
  ) {
    this.assertStaff(actor);
    const fixture = await prisma.fixture.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: fixtureId },
      select: { id: true, leagueId: true, status: true, homeTeamId: true, awayTeamId: true },
    });
    if (!fixture) throw new NotFoundException('Fixture not found');
    if (fixture.status !== 'played') {
      throw new BadRequestException('Only played fixtures can have their score corrected');
    }

    await prisma.fixture.update({
      where: { id: fixtureId },
      data: {
        homeScore: input.homeScore,
        awayScore: input.awayScore,
        recordedBy: actor.userId,
      },
    });

    await leagueEvents.fixtureResultRecorded(this.bus, {
      fixtureId,
      leagueId: fixture.leagueId,
      homeTeamId: fixture.homeTeamId,
      awayTeamId: fixture.awayTeamId,
      homeScore: input.homeScore,
      awayScore: input.awayScore,
    });

    return this.toFixturePublic(await this.fetchFixture(fixtureId));
  }

  // ─── Standings (computed on read) ─────────────────────────────────────────

  async standings(leagueId: string) {
    const league = await prisma.league.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: leagueId, deletedAt: null },
      include: {
        teams: { select: { id: true, name: true, tag: true, primaryColor: true, secondaryColor: true } },
      },
    });
    if (!league) throw new NotFoundException('League not found');

    const played = await prisma.fixture.findMany({
      where: { tenantId: PILOT_TENANT_ID, leagueId, status: 'played' },
      select: { homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true, playedAt: true },
    });

    const seeds: TeamSeed[] = league.teams.map((t) => ({
      id: t.id,
      name: t.name,
      tag: t.tag,
      primaryColor: t.primaryColor ?? null,
      secondaryColor: t.secondaryColor ?? null,
    }));

    const fixtures = played
      .filter((f) => f.homeScore !== null && f.awayScore !== null)
      .map((f) => ({
        homeTeamId: f.homeTeamId,
        awayTeamId: f.awayTeamId,
        homeScore: f.homeScore as number,
        awayScore: f.awayScore as number,
        playedAt: f.playedAt,
      }));

    return computeStandings(seeds, fixtures, {
      pointsWin: league.pointsWin,
      pointsDraw: league.pointsDraw,
      pointsLoss: league.pointsLoss,
      tieBreakers: league.tieBreakers,
    });
  }

  // ─── League requests (player/attendant request → admin approve) ───────────

  async requestCreate(
    actor: Actor,
    input: {
      name: string;
      season?: string;
      matchDays?: number[];
      startDate: Date;
      endDate: Date;
      pointsWin?: number;
      pointsDraw?: number;
      pointsLoss?: number;
      tieBreakers?: string[];
      notes?: string;
    },
  ) {
    if (actor.role !== 'player' && actor.role !== 'attendant') {
      throw new ForbiddenException('Only players and attendants can request a league');
    }
    if (input.endDate <= input.startDate) {
      throw new BadRequestException('endDate must be after startDate');
    }
    // Reject a request that would definitely clash on approve — same name check
    // the admin create path does; the admin still decides, so no name-block here.
    return prisma.leagueRequest.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        requesterId: actor.userId,
        requesterRole: actor.role,
        name: input.name,
        season: input.season ?? null,
        matchDays: input.matchDays ?? [1, 3, 5, 6, 7],
        startDate: input.startDate,
        endDate: input.endDate,
        pointsWin: input.pointsWin ?? 3,
        pointsDraw: input.pointsDraw ?? 1,
        pointsLoss: input.pointsLoss ?? 0,
        tieBreakers: input.tieBreakers ?? ['GD', 'GF', 'H2H', 'NAME'],
        notes: input.notes ?? null,
      },
    });
  }

  async listRequests(actor: Actor) {
    const isAdminActor = this.isAdmin(actor);
    const rows = isAdminActor
      ? await prisma.leagueRequest.findMany({
          where: { tenantId: PILOT_TENANT_ID },
          orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
          take: 200,
        })
      : await prisma.leagueRequest.findMany({
          where: { tenantId: PILOT_TENANT_ID, requesterId: actor.userId },
          orderBy: { createdAt: 'desc' },
          take: 100,
        });

    const ids = Array.from(new Set(rows.map((r) => r.requesterId)));
    if (ids.length === 0) return rows;
    const [players, staff] = await Promise.all([
      prisma.player.findMany({
        where: { tenantId: PILOT_TENANT_ID, id: { in: ids } },
        select: { id: true, username: true },
      }),
      prisma.staffUser.findMany({
        where: { tenantId: PILOT_TENANT_ID, id: { in: ids } },
        select: { id: true, username: true, displayName: true },
      }),
    ]);
    const nameMap = new Map<string, string | null>();
    for (const p of players) nameMap.set(p.id, p.username ?? null);
    for (const s of staff) {
      if (!nameMap.has(s.id)) nameMap.set(s.id, s.username ?? s.displayName ?? null);
    }
    return rows.map((r) => ({ ...r, requesterName: nameMap.get(r.requesterId) ?? null }));
  }

  async approveRequest(actor: Actor, requestId: string) {
    this.assertAdmin(actor);
    const req = await prisma.leagueRequest.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: requestId },
    });
    if (!req) throw new NotFoundException('League request not found');
    if (req.status !== 'PENDING') {
      throw new ConflictException(`Request already ${req.status.toLowerCase()}`);
    }

    const clash = await prisma.league.findFirst({
      where: { tenantId: PILOT_TENANT_ID, name: req.name, deletedAt: null },
      select: { id: true },
    });
    if (clash) throw new ConflictException('League name already taken');

    const created = await prisma.$transaction(async (tx) => {
      const league = await tx.league.create({
        data: {
          tenantId: PILOT_TENANT_ID,
          name: req.name,
          season: req.season,
          matchDays: req.matchDays,
          startDate: req.startDate,
          endDate: req.endDate,
          pointsWin: req.pointsWin,
          pointsDraw: req.pointsDraw,
          pointsLoss: req.pointsLoss,
          tieBreakers: req.tieBreakers,
          status: 'draft',
        },
        include: { teams: { select: { id: true, name: true, tag: true, primaryColor: true, secondaryColor: true } } },
      });
      await tx.leagueRequest.update({
        where: { id: requestId },
        data: {
          status: 'APPROVED',
          decidedAt: new Date(),
          decidedBy: actor.userId,
          leagueId: league.id,
        },
      });
      return league;
    });

    await leagueEvents.created(this.bus, { leagueId: created.id, name: created.name });
    return this.toLeaguePublic(created);
  }

  async rejectRequest(actor: Actor, requestId: string, reason: string) {
    this.assertAdmin(actor);
    const req = await prisma.leagueRequest.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: requestId },
    });
    if (!req) throw new NotFoundException('League request not found');
    if (req.status !== 'PENDING') {
      throw new ConflictException(`Request already ${req.status.toLowerCase()}`);
    }
    return prisma.leagueRequest.update({
      where: { id: requestId },
      data: {
        status: 'REJECTED',
        decidedAt: new Date(),
        decidedBy: actor.userId,
        rejectionReason: reason,
      },
    });
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  /**
   * All fixtures for a team (league), with resolved home/away names — feeds the
   * standings drill-down modal. Includes scheduled + played + postponed + cancelled.
   */
  async teamMatches(teamId: string, take = 50) {
    const team = await prisma.team.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: teamId, deletedAt: null },
      select: { id: true, name: true, tag: true, primaryColor: true, secondaryColor: true },
    });
    if (!team) throw new NotFoundException('Team not found');

    const fixtures = await prisma.fixture.findMany({
      where: {
        tenantId: PILOT_TENANT_ID,
        OR: [{ homeTeamId: teamId }, { awayTeamId: teamId }],
      },
      orderBy: { scheduledAt: 'desc' },
      take,
      include: {
        league: { select: { id: true, name: true, season: true } },
        homeTeam: { select: { id: true, name: true, tag: true, primaryColor: true, secondaryColor: true } },
        awayTeam: { select: { id: true, name: true, tag: true, primaryColor: true, secondaryColor: true } },
      },
    });

    return {
      team,
      matches: fixtures.map((f) => ({
        id: f.id,
        leagueId: f.leagueId,
        leagueName: f.league?.name ?? null,
        leagueSeason: f.league?.season ?? null,
        homeTeamId: f.homeTeamId,
        awayTeamId: f.awayTeamId,
        homeTeam: f.homeTeam,
        awayTeam: f.awayTeam,
        scheduledAt: f.scheduledAt,
        status: f.status,
        homeScore: f.homeScore,
        awayScore: f.awayScore,
        playedAt: f.playedAt,
        recordedBy: f.recordedBy,
        roundIndex: f.roundIndex ?? null,
      })),
    };
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private async fetchFixture(id: string) {
    const f = await prisma.fixture.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id },
      include: {
        homeTeam: { select: { id: true, name: true, tag: true, primaryColor: true, secondaryColor: true } },
        awayTeam: { select: { id: true, name: true, tag: true, primaryColor: true, secondaryColor: true } },
      },
    });
    if (!f) throw new NotFoundException('Fixture not found');
    return f;
  }

  private toFixturePublic(f: {
    id: string;
    leagueId: string;
    homeTeamId: string;
    awayTeamId: string;
    scheduledAt: Date;
    status: string;
    homeScore: number | null;
    awayScore: number | null;
    playedAt: Date | null;
    recordedBy: string | null;
    roundIndex?: number | null;
    homeTeam?: { id: string; name: string; tag: string; primaryColor: string | null; secondaryColor: string | null } | null;
    awayTeam?: { id: string; name: string; tag: string; primaryColor: string | null; secondaryColor: string | null } | null;
  }) {
    return {
      id: f.id,
      leagueId: f.leagueId,
      homeTeamId: f.homeTeamId,
      awayTeamId: f.awayTeamId,
      homeTeam: f.homeTeam ?? null,
      awayTeam: f.awayTeam ?? null,
      scheduledAt: f.scheduledAt,
      status: f.status,
      homeScore: f.homeScore,
      awayScore: f.awayScore,
      playedAt: f.playedAt,
      recordedBy: f.recordedBy,
      roundIndex: f.roundIndex ?? null,
    };
  }

  private toLeaguePublic(l: {
    id: string;
    name: string;
    season: string | null;
    matchDays: number[];
    startDate: Date;
    endDate: Date;
    pointsWin: number;
    pointsDraw: number;
    pointsLoss: number;
    tieBreakers: string[];
    status: string;
    createdAt: Date;
    teams?: Array<{ id: string; name: string; tag: string; primaryColor: string | null; secondaryColor: string | null }>;
  }) {
    return {
      id: l.id,
      name: l.name,
      season: l.season,
      matchDays: l.matchDays,
      startDate: l.startDate,
      endDate: l.endDate,
      pointsWin: l.pointsWin,
      pointsDraw: l.pointsDraw,
      pointsLoss: l.pointsLoss,
      tieBreakers: l.tieBreakers,
      status: l.status,
      teams: l.teams ?? [],
      createdAt: l.createdAt,
    };
  }
}
