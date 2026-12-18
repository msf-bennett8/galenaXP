import { render, screen, fireEvent } from '@testing-library/react';
import { AccountMenuModal } from '@galena-xp/ui';

const user = {
  role: 'superadmin' as const,
  email: 'zablonbennett.nextgen@gmail.com',
  username: 'zablonbennett.nextgen',
};

function renderModal(over: Partial<React.ComponentProps<typeof AccountMenuModal>> = {}) {
  const onClose = jest.fn();
  const onLogout = jest.fn();
  render(
    <AccountMenuModal
      open
      onClose={onClose}
      user={user}
      onLogout={onLogout}
      {...over}
    />,
  );
  return { onClose, onLogout };
}

describe('AccountMenuModal', () => {
  it('renders user header + role badge', () => {
    renderModal();
    expect(screen.getByText('zablonbennett.nextgen')).toBeInTheDocument();
    expect(screen.getByText('zablonbennett.nextgen@gmail.com')).toBeInTheDocument();
    expect(screen.getByText('Superadmin')).toBeInTheDocument();
  });

  it('does not render the team switcher (moved to the panel header)', () => {
    renderModal();
    expect(screen.queryByText('Team switcher')).not.toBeInTheDocument();
    expect(screen.queryByText('Switch workspace')).not.toBeInTheDocument();
  });

  it('calls onLogout when Logout is clicked', () => {
    const { onLogout } = renderModal();
    fireEvent.click(screen.getByRole('button', { name: /logout/i }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('renders menu rows', () => {
    renderModal();
    expect(screen.getByText('Homepage')).toBeInTheDocument();
    expect(screen.getByText('Theme settings')).toBeInTheDocument();
    expect(screen.getByText('Docs')).toBeInTheDocument();
    expect(screen.getByText('Ask for a role')).toBeInTheDocument();
  });
});
