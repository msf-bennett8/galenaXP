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
  const onSwitchRole = jest.fn();
  render(
    <AccountMenuModal
      open
      onClose={onClose}
      user={user}
      showRoleSwitcher
      onSwitchRole={onSwitchRole}
      onLogout={onLogout}
      {...over}
    />,
  );
  return { onClose, onLogout, onSwitchRole };
}

describe('AccountMenuModal', () => {
  it('renders user header + role badge', () => {
    renderModal();
    expect(screen.getByText('zablonbennett.nextgen')).toBeInTheDocument();
    expect(screen.getByText('zablonbennett.nextgen@gmail.com')).toBeInTheDocument();
    // "Superadmin" appears twice: the header badge + the role-switcher trigger.
    expect(screen.getAllByText('Superadmin').length).toBeGreaterThanOrEqual(1);
  });

  it('renders team switcher + teams', () => {
    renderModal();
    expect(screen.getByText('Team switcher')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Search teams…')).toBeInTheDocument();
    expect(screen.getByText('Acme Inc (demo team)')).toBeInTheDocument();
    expect(screen.getByText('Create team')).toBeInTheDocument();
  });

  it('renders the role switcher when showRoleSwitcher is true', () => {
    renderModal();
    expect(screen.getByText('Active role')).toBeInTheDocument();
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
