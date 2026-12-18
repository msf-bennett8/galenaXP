import { render, screen, fireEvent } from '@testing-library/react';
import { NotificationModal } from '@galena-xp/ui';

describe('NotificationModal', () => {
  it('renders tabs and sample notifications when open', () => {
    render(<NotificationModal open onClose={jest.fn()} />);
    expect(screen.getByRole('tab', { name: /inbox/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /archive/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /comments/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/search notifications/i)).toBeInTheDocument();
  });

  it('switches to Archive tab', () => {
    render(<NotificationModal open onClose={jest.fn()} />);
    fireEvent.click(screen.getByRole('tab', { name: /archive/i }));
    expect(screen.getByRole('tab', { name: /archive/i })).toHaveAttribute('aria-selected', 'true');
  });

  it('renders nothing when closed', () => {
    const { container } = render(<NotificationModal open={false} onClose={jest.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders Mark all as read + Archive all buttons', () => {
    render(<NotificationModal open onClose={jest.fn()} />);
    expect(screen.getByRole('button', { name: /mark all as read/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /archive all/i })).toBeInTheDocument();
  });
});
