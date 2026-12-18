import { render, screen, fireEvent } from '@testing-library/react';
import { TeamSwitcherModal } from '@galena-xp/ui';

const user = {
  role: 'superadmin' as const,
  email: 'zablonbennett.nextgen@gmail.com',
  username: 'zablonbennett.nextgen',
};

function renderModal(over: Partial<React.ComponentProps<typeof TeamSwitcherModal>> = {}) {
  const onClose = jest.fn();
  const onSwitchRole = jest.fn();
  render(
    <TeamSwitcherModal
      open
      onClose={onClose}
      user={user}
      showRoleSwitcher
      onSwitchRole={onSwitchRole}
      {...over}
    />,
  );
  return { onClose, onSwitchRole };
}

describe('TeamSwitcherModal', () => {
  it('renders the header + search + teams', () => {
    renderModal();
    expect(screen.getByText('Team switcher')).toBeInTheDocument();
    expect(screen.getByText('Switch workspace')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Search teams…')).toBeInTheDocument();
    expect(screen.getByText('Acme Inc (demo team)')).toBeInTheDocument();
    expect(screen.getByText('Create team')).toBeInTheDocument();
  });

  it('shows the current team name derived from the user', () => {
    renderModal();
    expect(screen.getByText(/zablonbennett's workspace/i)).toBeInTheDocument();
  });

  it('renders the Active role block when showRoleSwitcher is true', () => {
    renderModal();
    expect(screen.getByText('Active role')).toBeInTheDocument();
  });

  it('does not render the Active role block when showRoleSwitcher is false', () => {
    renderModal({ showRoleSwitcher: false });
    expect(screen.queryByText('Active role')).not.toBeInTheDocument();
  });

  it('switches role via the listbox', () => {
    const { onSwitchRole } = renderModal();
    fireEvent.click(screen.getByRole('button', { name: /superadmin/i }));
    fireEvent.click(screen.getByRole('button', { name: /^admin$/i }));
    expect(onSwitchRole).toHaveBeenCalledWith('admin');
  });
});
