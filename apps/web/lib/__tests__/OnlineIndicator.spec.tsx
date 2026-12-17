import { render, screen, act } from '@testing-library/react';
import { OnlineIndicator } from '@/components/OnlineIndicator';

jest.mock('@/lib/offline/mutate', () => ({
  pendingCount: jest.fn(),
  drainQueue: jest.fn(),
}));

import { pendingCount, drainQueue } from '@/lib/offline/mutate';

const mockedPendingCount = pendingCount as jest.Mock;
const mockedDrainQueue = drainQueue as jest.Mock;

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', {
    configurable: true,
    value,
  });
}

describe('OnlineIndicator', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockedPendingCount.mockReset().mockResolvedValue(0);
    mockedDrainQueue.mockReset().mockResolvedValue({ drained: 0, failed: 0 });
    global.fetch = jest.fn().mockResolvedValue({ status: 200 }) as unknown as typeof fetch;
    setOnline(true);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('renders nothing when online with no pending changes', async () => {
    const { container } = render(<OnlineIndicator />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(container).toBeEmptyDOMElement();
  });

  it('shows banner immediately on offline event and hides after 15s burst', async () => {
    render(<OnlineIndicator />);
    await act(async () => { await Promise.resolve(); });

    setOnline(false);
    await act(async () => {
      window.dispatchEvent(new Event('offline'));
      await Promise.resolve();
    });

    expect(screen.getByText(/you are offline/i)).toBeInTheDocument();

    await act(async () => {
      jest.advanceTimersByTime(15_000);
    });
    expect(screen.queryByText(/you are offline/i)).not.toBeInTheDocument();
  });

  it('keeps banner visible while queued changes exist', async () => {
    mockedPendingCount.mockResolvedValue(3);
    render(<OnlineIndicator />);
    await act(async () => { await Promise.resolve(); });

    setOnline(false);
    await act(async () => {
      window.dispatchEvent(new Event('offline'));
      await Promise.resolve();
    });

    expect(screen.getByText(/offline — 3 changes queued/i)).toBeInTheDocument();

    await act(async () => {
      jest.advanceTimersByTime(15_000);
    });
    // still visible because pending > 0
    expect(screen.getByText(/offline — 3 changes queued/i)).toBeInTheDocument();
  });
});
