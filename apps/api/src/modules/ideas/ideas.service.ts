import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { $Enums } from '@prisma/client';
import { prisma } from '@galena-xp/database';
import type { AuthUser } from '../iam/roles';
import type { CreateIdeaInput, IdeaRoleScope } from '@galena-xp/shared';

const PILOT_TENANT_ID = 'galena-xp-pilot';

type PrismaIdeaRoleScope = $Enums.IdeaRoleScope;

/**
 * Wire (shared, hyphenated) <-> Prisma enum identifier (underscored).
 * The DB stores the hyphenated values via @map(...); Prisma's TS type and
 * runtime value use the identifier form. Map at this boundary so:
 *   - shared IdeaRoleScope, DTO validation, and the web client keep the
 *     hyphenated wire format, and
 *   - Prisma queries/writes use the identifier form it expects.
 */
const WIRE_TO_PRISMA: Record<IdeaRoleScope, PrismaIdeaRoleScope> = {
  'superadmin-private': 'superadmin_private',
  'superadmin-public': 'superadmin_public',
  'admin-private': 'admin_private',
  'admin-public': 'admin_public',
};

const PRISMA_TO_WIRE: Record<PrismaIdeaRoleScope, IdeaRoleScope> = {
  superadmin_private: 'superadmin-private',
  superadmin_public: 'superadmin-public',
  admin_private: 'admin-private',
  admin_public: 'admin-public',
};

/** Present an Idea row with the wire (hyphenated) roleScope. */
function toWireIdea<T extends { roleScope: PrismaIdeaRoleScope }>(
  idea: T,
): Omit<T, 'roleScope'> & { roleScope: IdeaRoleScope } {
  return { ...idea, roleScope: PRISMA_TO_WIRE[idea.roleScope] };
}

@Injectable()
export class IdeasService {
  async list(user: AuthUser) {
    const scopes = this.visibleScopes(user.role);
    const ideas = await prisma.idea.findMany({
      where: {
        tenantId: PILOT_TENANT_ID,
        deletedAt: null,
        roleScope: { in: scopes.map((s) => WIRE_TO_PRISMA[s]) },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return ideas.map(toWireIdea);
  }

  async create(actorId: string, user: AuthUser, input: CreateIdeaInput) {
    const scopes = this.visibleScopes(user.role);
    if (!scopes.includes(input.roleScope)) {
      throw new ForbiddenException('You cannot create an idea in that scope.');
    }
    const idea = await prisma.idea.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        title: input.title.trim(),
        body: input.body.trim(),
        status: 'OPEN',
        roleScope: WIRE_TO_PRISMA[input.roleScope],
        authorId: actorId,
        tags: input.tags ?? [],
      },
    });
    return toWireIdea(idea);
  }

  async updateStatus(id: string, user: AuthUser, status: 'OPEN' | 'PLANNED' | 'DONE' | 'REJECTED') {
    const idea = await prisma.idea.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id, deletedAt: null },
    });
    if (!idea) throw new NotFoundException('Idea not found');
    if (!this.visibleScopes(user.role).includes(PRISMA_TO_WIRE[idea.roleScope])) {
      throw new ForbiddenException('You cannot change this idea.');
    }
    const updated = await prisma.idea.update({ where: { id }, data: { status } });
    return toWireIdea(updated);
  }

  async softDelete(id: string, user: AuthUser) {
    const idea = await prisma.idea.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id, deletedAt: null },
    });
    if (!idea) throw new NotFoundException('Idea not found');
    if (!this.visibleScopes(user.role).includes(PRISMA_TO_WIRE[idea.roleScope])) {
      throw new ForbiddenException('You cannot delete this idea.');
    }
    const updated = await prisma.idea.update({ where: { id }, data: { deletedAt: new Date() } });
    return toWireIdea(updated);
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
