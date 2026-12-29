import { stationName, statusVariant } from '../bookings-helpers';

describe('bookings-helpers', () => {
  describe('stationName', () => {
    it('maps a known station id to its name', () => {
      expect(stationName('01186361-1997-4c83-9f50-dbf69a2595eb')).toBe('Station 1');
      expect(stationName('0c277e80-0a47-4202-8fa9-ef9eb46c3818')).toBe('Station 2');
    });

    it('falls back to the first 8 chars for an unknown id', () => {
      expect(stationName('abcdef12-3456-7890-abcd-ef1234567890')).toBe('abcdef12');
    });
  });

  describe('statusVariant', () => {
    it('confirmed/completed -> success', () => {
      expect(statusVariant('confirmed')).toBe('success');
      expect(statusVariant('completed')).toBe('success');
    });

    it('pending -> warning', () => {
      expect(statusVariant('pending')).toBe('warning');
    });

    it('no-show/cancelled/expired -> danger', () => {
      expect(statusVariant('no-show')).toBe('danger');
      expect(statusVariant('cancelled')).toBe('danger');
      expect(statusVariant('expired')).toBe('danger');
    });

    it('unknown -> muted', () => {
      expect(statusVariant('weird-status')).toBe('muted');
    });
  });
});
