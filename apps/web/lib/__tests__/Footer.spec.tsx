import { render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { Footer } from '@galena-xp/ui';
import en from '../../messages/en.json';

function renderFooter(role?: 'player' | 'attendant' | 'admin' | 'superadmin') {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <Footer role={role} version="1.0.0" />
    </NextIntlClientProvider>,
  );
}

describe('Footer', () => {
  it('renders as contentinfo landmark with accessible name', () => {
    renderFooter();
    const footer = screen.getByRole('contentinfo');
    expect(footer).toBeInTheDocument();
    expect(footer).toHaveAttribute('aria-labelledby', 'footer-heading');
  });

  it('renders the brand tagline', () => {
    renderFooter();
    expect(screen.getByText(/live pilot lounge running on Galena/i)).toBeInTheDocument();
  });

  it('renders exactly four navigation groups', () => {
    renderFooter();
    expect(screen.getByRole('navigation', { name: 'Operations' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Players' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Company' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Legal' })).toBeInTheDocument();
  });

  it('renders five links per group for superadmin', () => {
    renderFooter('superadmin');
    const ops = screen.getByRole('navigation', { name: 'Operations' });
    expect(within(ops).getAllByRole('link')).toHaveLength(5);
    const players = screen.getByRole('navigation', { name: 'Players' });
    expect(within(players).getAllByRole('link')).toHaveLength(5);
    const company = screen.getByRole('navigation', { name: 'Company' });
    expect(within(company).getAllByRole('link')).toHaveLength(5);
    const legal = screen.getByRole('navigation', { name: 'Legal' });
    expect(within(legal).getAllByRole('link')).toHaveLength(5);
  });

  it('hides the Lounge-in-a-Box playbook for non-superadmin', () => {
    renderFooter('player');
    expect(
      screen.queryByRole('link', { name: /lounge-in-a-box playbook/i }),
    ).not.toBeInTheDocument();
  });

  it('renders the settings link with accessible label', () => {
    renderFooter();
    const settingsLink = screen.getByRole('link', { name: /settings/i });
    expect(settingsLink).toHaveAttribute('href', '/settings');
  });

  it('applies focus-visible ring and 44px target to links', () => {
    renderFooter();
    const link = screen.getByRole('link', { name: /lounge status/i });
    expect(link.className).toContain('focus-visible:ring-2');
    expect(link.className).toContain('min-h-[44px]');
  });

  it('keeps all preferences controls in the footer', () => {
    renderFooter();
    expect(screen.getByLabelText(/theme/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/text size/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/language/i)).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: /reduce motion/i })).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: /high contrast/i })).toBeInTheDocument();
  });
});
