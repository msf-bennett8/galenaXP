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

  it('renders the product-description brand tagline', () => {
    renderFooter();
    expect(
      screen.getByText(/live control room for a real PlayStation lounge/i),
    ).toBeInTheDocument();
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
    // Company gained "Invest" (and includes the superadmin-gated Lounge-in-a-Box
    // link when rendered as superadmin), so it has 6 links; the other groups have 5.
    const expectedByGroup: Record<string, number> = {
      Operations: 5,
      Players: 5,
      Company: 6,
      Legal: 5,
    };
    for (const group of ['Operations', 'Players', 'Company', 'Legal']) {
      const nav = screen.getByRole('navigation', { name: group });
      expect(within(nav).getAllByRole('link')).toHaveLength(expectedByGroup[group]!);
    }
  });

  it('hides the Lounge-in-a-Box playbook for non-superadmin', () => {
    renderFooter('player');
    expect(
      screen.queryByRole('link', { name: /lounge-in-a-box playbook/i }),
    ).not.toBeInTheDocument();
  });

  it('places the settings link inside the preferences card', () => {
    renderFooter();
    const settingsLink = screen.getByRole('link', { name: /settings/i });
    expect(settingsLink).toHaveAttribute('href', '/settings');

    const preferencesFieldset = screen.getByRole('group', { name: /preferences/i });

    // Walk up to the nearest rounded-lg card and confirm both live inside it.
    const findCard = (el: HTMLElement | null): HTMLElement | null => {
      let cur: HTMLElement | null = el;
      while (cur) {
        if (cur.className.includes('rounded-lg')) return cur;
        cur = cur.parentElement;
      }
      return null;
    };

    const settingsCard = findCard(settingsLink);
    const preferencesCard = findCard(preferencesFieldset);
    expect(settingsCard).not.toBeNull();
    expect(settingsCard).toBe(preferencesCard);
  });

  it('uses foreground link color and primary hover (GalenaHub parity)', () => {
    renderFooter();
    const link = screen.getByRole('link', { name: /lounge status/i });
    expect(link.className).toContain('text-foreground/70');
    expect(link.className).toContain('hover:text-primary');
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

  it('renders the bottom row with copyright, group pill, and demo line', () => {
    renderFooter();
    expect(screen.getByText(/GalenaXP\. All rights reserved\./i)).toBeInTheDocument();
    expect(screen.getByText(/Galena Group/i)).toBeInTheDocument();
    expect(screen.getByText(/Demo it or it didn't happen\./i)).toBeInTheDocument();
  });
});
