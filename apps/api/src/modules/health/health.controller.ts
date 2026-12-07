import { Controller, Get, Logger } from '@nestjs/common';
import { prisma } from '@galena-xp/database';

@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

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
      return { status: 'ready', checks };
    } catch (err) {
      checks.db = 'down';
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`DB readiness check failed: ${message}`);
      const hint = redactDbError(message);
      return { status: 'not_ready', checks, hint };
    }
  }
}

function redactDbError(message: string): string {
  return message
    .replace(/postgres(ql)?:\/\/[^\s]+/g, 'postgresql://***')
    .replace(/password=[^\s&]+/g, 'password=***')
    .slice(0, 300);
}
