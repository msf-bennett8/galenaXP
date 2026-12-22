import { Injectable } from '@nestjs/common';
import { prisma } from '@galena-xp/database';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class JobsService {
  /** Recent ops activity — handoffs, checklists, shift reports, player audits — last 30. */
  async recent() {
    const [handoffs, checklists, shifts, audits] = await Promise.all([
      prisma.handoffNote.findMany({
        where: { tenantId: PILOT_TENANT_ID },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      prisma.checklist.findMany({
        where: { tenantId: PILOT_TENANT_ID },
        orderBy: { completedAt: 'desc' },
        take: 30,
      }),
      prisma.shiftReport.findMany({
        where: { tenantId: PILOT_TENANT_ID },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      prisma.playerAuditLog.findMany({
        where: { tenantId: PILOT_TENANT_ID },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
    ]);

    const rows = [
      ...handoffs.map((h) => ({
        id: `handoff:${h.id}`,
        kind: 'handoff',
        at: h.createdAt.toISOString(),
        actorId: h.attendantId,
        summary: `Shift handoff — ${h.content.slice(0, 80)}`,
        href: '/operator#handoff',
      })),
      ...checklists.map((c) => ({
        id: `checklist:${c.id}`,
        kind: 'checklist',
        at: c.completedAt.toISOString(),
        actorId: c.attendantId,
        summary: `${c.type} checklist — ${c.type === 'opening' ? 'opening' : 'closing'} submitted`,
        href: '/checklists',
      })),
      ...shifts.map((s) => ({
        id: `shift:${s.id}`,
        kind: 'shift',
        at: s.createdAt.toISOString(),
        actorId: s.attendantId,
        summary: `Shift ${s.status} — expected KSh ${(s.expectedTotal / 100).toFixed(0)}, actual KSh ${(s.actualTotal / 100).toFixed(0)}, variance KSh ${(s.variance / 100).toFixed(0)}`,
        href: '/reconcile',
      })),
      ...audits.map((a) => ({
        id: `audit:${a.id}`,
        kind: 'audit',
        at: a.createdAt.toISOString(),
        actorId: a.actorId,
        summary: `Player ${a.action} (${a.actorRole})${a.reason ? ` — ${a.reason}` : ''}`,
        href: '/users',
      })),
    ];

    rows.sort((a, b) => (a.at < b.at ? 1 : -1));
    return rows.slice(0, 100);
  }
}
