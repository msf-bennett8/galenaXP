import { Controller, Get } from '@nestjs/common';
import { prisma } from '@galena-xp/database';

@Controller('health')
export class HealthController {
  @Get('live')
  live() {
    return { status: 'alive', uptimeMs: process.uptime() * 1000 };
  }

  @Get('ready')
  async ready() {
    const checks: Record<string, string> = { api: 'up' };
    try {
      await prisma.$queryRaw`SELECT 1`;
      checks.db = 'up';
    } catch {
      checks.db = 'down';
      return { status: 'not_ready', checks };
    }
    return { status: 'ready', checks };
  }
}