jest.mock('@galena-xp/database', () => ({
  prisma: {
    helpdeskTicket: { update: jest.fn() },
  },
}));

import { prisma } from '@galena-xp/database';
import { HelpdeskService } from '../src/modules/helpdesk/helpdesk.service';

describe('HelpdeskService.updateStatus', () => {
  const svc = new HelpdeskService();

  beforeEach(() => {
    (prisma.helpdeskTicket.update as jest.Mock).mockReset();
    (prisma.helpdeskTicket.update as jest.Mock).mockResolvedValue({ id: 'x' });
  });

  it('sets resolvedAt when status=resolved', async () => {
    await svc.updateStatus('x', 'resolved');
    const call = (prisma.helpdeskTicket.update as jest.Mock).mock.calls[0][0];
    expect(call.data.status).toBe('resolved');
    expect(call.data.resolvedAt).toBeInstanceOf(Date);
  });

  it('sets resolvedAt when status=closed', async () => {
    await svc.updateStatus('x', 'closed');
    const call = (prisma.helpdeskTicket.update as jest.Mock).mock.calls[0][0];
    expect(call.data.status).toBe('closed');
    expect(call.data.resolvedAt).toBeInstanceOf(Date);
  });

  it('clears resolvedAt when status reopens to open', async () => {
    await svc.updateStatus('x', 'open');
    const call = (prisma.helpdeskTicket.update as jest.Mock).mock.calls[0][0];
    expect(call.data.resolvedAt).toBeNull();
  });

  it('clears resolvedAt for in-progress', async () => {
    await svc.updateStatus('x', 'in-progress');
    const call = (prisma.helpdeskTicket.update as jest.Mock).mock.calls[0][0];
    expect(call.data.resolvedAt).toBeNull();
  });
});
