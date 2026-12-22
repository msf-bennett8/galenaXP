import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import type { AuthUser } from '../iam/roles';
import type { CreateIdeaInput, IdeaRoleScope } from '@galena-xp/shared';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class IdeasService {
  async list(user: AuthUser) {
    const scopes = this.visibleScopes(user.role);
    return prisma.idea.findMany({
      where: {
        tenantId: PILOT_TENANT_ID,
        deletedAt: null,
        roleScope: { in: scopes },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async create(actorId: string, user: AuthUser, input: CreateIdeaInput) {
    const scopes = this.visibleScopes(user.role);
    if (!scopes.includes(input.roleScope)) {
      throw new ForbiddenException('You cannot create an idea in that scope.');
    }
    return prisma.idea.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        title: input.title.trim(),
        body: input.body.trim(),
        status: 'OPEN',
        roleScope: input.roleScope,
        authorId: actorId,
        tags: input.tags ?? [],
      },
    });
  }

  async updateStatus(id: string, user: AuthUser, status: 'OPEN' | 'PLANNED' | 'DONE' | 'REJECTED') {
    const idea = await prisma.idea.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id, deletedAt: null },
    });
    if (!idea) throw new NotFoundException('Idea not found');
    if (!this.visibleScopes(user.role).includes(idea.roleScope)) {
      throw new ForbiddenException('You cannot change this idea.');
    }
    return prisma.idea.update({ where: { id }, data: { status } });
  }

  async softDelete(id: string, user: AuthUser) {
    const idea = await prisma.idea.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id, deletedAt: null },
    });
    if (!idea) throw new NotFoundException('Idea not found');
    if (!this.visibleScopes(user.role).includes(idea.roleScope)) {
      throw new ForbiddenException('You cannot delete this idea.');
    }
    return prisma.idea.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  /** Scopes visible to a role — superadmin sees all four, admin sees admin + superadmin-public. */
  private visibleScopes(role: AuthUser['role']): IdeaRoleScope[] {
    if (role === 'superadmin') {
      return ['superadmin-private', 'superadmin-public', 'admin-private', 'admin-public'];
    }
    if (role === 'admin') {
      return ['admin-private', 'admin-public', 'superadmin-public'];
    }
    return [];
  }
}
