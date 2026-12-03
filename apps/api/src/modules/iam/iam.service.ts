import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AuthUser, Role } from './roles';

/**
 * Phase 3 IAM service. Admin/superadmin credentials live in env for the pilot.
 * Player auth is delegated to Clerk (see Players module).
 * Attendant PIN sessions are minted here and short-lived.
 */
@Injectable()
export class IamService {
  constructor(private readonly jwt: JwtService) {}

  async issueAdminToken(input: {
    userId: string;
    tenantId: string;
    role: Role;
    email?: string;
  }): Promise<{ accessToken: string; expiresIn: string }> {
    const payload = { sub: input.userId, tenantId: input.tenantId, role: input.role, email: input.email };
    const accessToken = await this.jwt.signAsync(payload);
    return { accessToken, expiresIn: process.env.JWT_EXPIRES_IN ?? '1h' };
  }

  async issueAttendantPinSession(input: { attendantId: string; tenantId: string; pin: string }): Promise<{ accessToken: string }> {
    const expectedPin = process.env.ATTENDANT_DEFAULT_PIN ?? '0000';
    if (input.pin !== expectedPin) throw new UnauthorizedException('Invalid PIN');
    const payload = { sub: input.attendantId, tenantId: input.tenantId, role: 'attendant' as Role };
    const accessToken = await this.jwt.signAsync(payload, { expiresIn: '8h' });
    return { accessToken };
  }

  verifyAnyToken(token: string): Promise<AuthUser> {
    return this.jwt.verifyAsync<AuthUser>(token);
  }
}