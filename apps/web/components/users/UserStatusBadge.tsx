'use client';

import { Badge } from '@galena-xp/ui';
import { statusLabel, statusTone } from '@/lib/users-helpers';

export function UserStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant={statusTone(status)} aria-label={`Status: ${statusLabel(status)}`}>
      {statusLabel(status)}
    </Badge>
  );
}
