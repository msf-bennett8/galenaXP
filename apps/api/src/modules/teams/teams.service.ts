import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import type {
  AddTeamMemberInput,
  CreateTeamInput,
  CreateTeamJoinRequestInput,
  UpdateTeamInput,
} from '@galena-xp/shared';

const PILOT_TENANT_ID = 'galena-xp-pilot';

type Actor = { userId: string; role: string };

@Injectable()
export class TeamsService {
  private isAdmin(actor: Actor): boolean {
    return actor.role === 'admin' || actor.role === 'superadmin';
  }

  private async isCaptain(teamId: string, playerId: string): Promise<boolean> {
    const m = await prisma.teamMember.findFirst({
      where: { tenantId: PILOT_TENANT_ID, teamId, playerId, role: 'CAPTAIN' },
      select: { id: true },
    });
    return !!m;
  }

  async create(actor: Actor, input: CreateTeamInput) {
    const creator = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: actor.userId, deletedAt: null },
      select: { id: true, status: true },
    });
    if (!creator || creator.status !== 'ACTIVE') {
      throw new ForbiddenException('Only an active player account can create a team');
    }

    const clash = await prisma.team.findFirst({
      where: { tenantId: PILOT_TENANT_ID, name: input.name },
      select: { id: true },
    });
    if (clash) throw new ConflictException('Team name already taken');

    return prisma.team.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        name: input.name,
        tag: input.tag.toUpperCase(),
        description: input.description ?? null,
        creatorId: actor.userId,
        status: 'ACTIVE',
        members: {
          create: [{ tenantId: PILOT_TENANT_ID, playerId: actor.userId, role: 'CAPTAIN' }],
        },
      },
      include: {
        creator: { select: { username: true } },
        _count: { select: { members: true } },
      },
    });
  }

  async list(actor: Actor, mine = false) {
    const teams = await prisma.team.findMany({
      where: {
        tenantId: PILOT_TENANT_ID,
        deletedAt: null,
        ...(mine ? { members: { some: { playerId: actor.userId } } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        creator: { select: { username: true } },
        _count: { select: { members: true } },
      },
    });
    return teams.map((t) => this.toPublic(t));
  }

  async get(actor: Actor, id: string) {
    const team = await prisma.team.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id, deletedAt: null },
      include: {
        creator: { select: { username: true } },
        members: {
          include: { player: { select: { username: true } } },
          orderBy: { joinedAt: 'asc' },
        },
        joinRequests: {
          where: { status: 'PENDING' },
          include: { player: { select: { username: true } } },
          orderBy: { createdAt: 'desc' },
        },
        _count: { select: { members: true } },
      },
    });
    if (!team) throw new NotFoundException('Team not found');

    const captain = await this.isCaptain(id, actor.userId);
    const canSeeRequests = captain || this.isAdmin(actor);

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
    };
  }

  async update(actor: Actor, id: string, input: UpdateTeamInput) {
    await this.assertCanManage(actor, id);
    if (input.name) {
      const clash = await prisma.team.findFirst({
        where: { tenantId: PILOT_TENANT_ID, name: input.name, id: { not: id } },
        select: { id: true },
      });
      if (clash) throw new ConflictException('Team name already taken');
    }
    return prisma.team.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.tag !== undefined ? { tag: input.tag.toUpperCase() } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
      },
    });
  }

  async disband(actor: Actor, id: string) {
    await this.assertCanManage(actor, id);
    await prisma.team.update({ where: { id }, data: { status: 'DISBANDED', deletedAt: new Date() } });
    return { ok: true };
  }

  async requestJoin(actor: Actor, teamId: string, input: CreateTeamJoinRequestInput) {
    const team = await prisma.team.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: teamId, status: 'ACTIVE', deletedAt: null },
      select: { id: true },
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

    return prisma.teamJoinRequest.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        teamId,
        playerId: actor.userId,
        message: input.message ?? null,
      },
    });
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
      });
    } else {
      await prisma.teamJoinRequest.update({
        where: { id: requestId },
        data: { status: 'REJECTED', decidedAt: new Date(), decidedBy: actor.userId },
      });
    }
    return { ok: true };
  }

  async addMember(actor: Actor, teamId: string, input: AddTeamMemberInput) {
    await this.assertCanManage(actor, teamId);
    const player = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: input.playerId, deletedAt: null },
      select: { id: true },
    });
    if (!player) throw new NotFoundException('Player not found');

    await prisma.teamMember.upsert({
      where: { teamId_playerId: { teamId, playerId: input.playerId } },
      update: {},
      create: { tenantId: PILOT_TENANT_ID, teamId, playerId: input.playerId, role: 'MEMBER' },
    });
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
      throw new ForbiddenException('Cannot remove the captain — disband the team instead');
    }
    await prisma.teamMember.delete({ where: { id: member.id } });
    return { ok: true };
  }

  private async assertCanManage(actor: Actor, teamId: string) {
    const team = await prisma.team.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: teamId, deletedAt: null },
      select: { id: true },
    });
    if (!team) throw new NotFoundException('Team not found');
    if (this.isAdmin(actor)) return;
    const captain = await this.isCaptain(teamId, actor.userId);
    if (!captain) throw new ForbiddenException('Only the team captain or an admin can do this');
  }

  private toPublic(t: {
    id: string;
    name: string;
    tag: string;
    description: string | null;
    creatorId: string;
    status: string;
    createdAt: Date;
    creator?: { username: string } | null;
    _count?: { members: number };
  }) {
    return {
      id: t.id,
      name: t.name,
      tag: t.tag,
      description: t.description,
      creatorId: t.creatorId,
      creatorUsername: t.creator?.username ?? null,
      status: t.status,
      memberCount: t._count?.members ?? 0,
      createdAt: t.createdAt,
    };
  }
}
