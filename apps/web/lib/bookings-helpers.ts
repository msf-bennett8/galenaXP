/**
 * Pure booking-display helpers shared by the /bookings page and its tests.
 * Extracted so they can be unit-tested without rendering the page.
 */

const STATION_NAMES: Record<string, string> = {
  '01186361-1997-4c83-9f50-dbf69a2595eb': 'Station 1',
  '0c277e80-0a47-4202-8fa9-ef9eb46c3818': 'Station 2',
};

export function stationName(id: string): string {
  return STATION_NAMES[id] ?? id.slice(0, 8);
}

export type BookingStatusVariant = 'success' | 'warning' | 'danger' | 'muted' | 'default';

export function statusVariant(status: string): BookingStatusVariant {
  switch (status) {
    case 'confirmed':
    case 'completed':
      return 'success';
    case 'pending':
      return 'warning';
    case 'no-show':
    case 'cancelled':
    case 'expired':
      return 'danger';
    default:
      return 'muted';
  }
}
