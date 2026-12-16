import { Injectable, ExecutionContext, HttpException, HttpStatus } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { resolveClientIp, type ClientRequest } from '../http/client-ip';

interface Bucket {
  count: number;
  resetAt: number;
}

const LOGIN_WINDOW_MS = 60_000;
const LOGIN_LIMIT = 5;

const buckets = new Map<string, Bucket>();

function isLoginPath(path: string): boolean {
  return path.endsWith('/iam/admin/login') || path.endsWith('/iam/attendant/login');
}

function isWebhookPath(path: string): boolean {
  return path.includes('/payments/webhooks/');
}

@Injectable()
export class LoginThrottleGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, unknown>): Promise<string> {
    return resolveClientIp(req as unknown as ClientRequest);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<
      ClientRequest & { url?: string; routeOptions?: { url?: string } }
    >();
    // Match the routed pattern, so query strings and URL encoding can't dodge the limit.
    const path = req.routeOptions?.url ?? req.url ?? '';

    // Exempt the M-Pesa webhook: Safaricom retries aggressively and must never be throttled.
    if (isWebhookPath(path)) {
      return true;
    }

    // Apply strict limit only to the login endpoints.
    if (!isLoginPath(path)) {
      return super.canActivate(context);
    }

    const key = `${resolveClientIp(req)}:${path}`;
    const now = Date.now();
    const bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
      return true;
    }
    if (bucket.count >= LOGIN_LIMIT) {
      const retryAfterSec = Math.ceil((bucket.resetAt - now) / 1000);
      throw new HttpException(
        `Too many login attempts. Try again in ${retryAfterSec}s.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    bucket.count += 1;
    return true;
  }
}
