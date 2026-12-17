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

  it('renders exactly four group headers', () => {
    renderFooter();
    const headers = screen.getAllByRole('heading', { level: 3 });
    expect(headers.map((h) => h.textContent)).toEqual([
      'Operations',
      'Players',
      'Company',
      'Legal',
    ]);
  });

  it('renders five links per group for anonymous users (playbook hidden)', () => {
    renderFooter();
    const operations = screen.getByRole('navigation', { name: 'Operations' });
    expect(within(operations).getAllByRole('link')).toHaveLength(5);

    const players = screen.getByRole('navigation', { name: 'Players' });
    expect(within(players).getAllByRole('link')).toHaveLength(5);

    const company = screen.getByRole('navigation', { name: 'Company' });
    // playbook is superadmin-gated, so 4 visible for anonymous
    expect(within(company).getAllByRole('link')).toHaveLength(4);

    const legal = screen.getByRole('navigation', { name: 'Legal' });
    expect(within(legal).getAllByRole('link')).toHaveLength(5);
  });

  it('shows the Lounge-in-a-Box playbook only for superadmin', () => {
    renderFooter('superadmin');
    expect(
      screen.getByRole('link', { name: /lounge-in-a-box playbook/i }),
    ).toBeInTheDocument();

    // re-render as player: playbook must be hidden
    renderFooter('player');
    expect(
      screen.queryByRole('link', { name: /lounge-in-a-box playbook/i }),
    ).not.toBeInTheDocument();
  });

  it('applies focus-visible ring classes and 44px target size to links', () => {
    renderFooter();
    const link = screen.getByRole('link', { name: /lounge status/i });
    expect(link.className).toContain('focus-visible:ring-2');
    expect(link.className).toContain('min-h-[44px]');
  });

  it('renders all five legal links', () => {
    renderFooter();
    expect(screen.getByRole('link', { name: /terms of service/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /privacy policy/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /refund policy/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /child protection/i })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /community guidelines & safety/i }),
    ).toBeInTheDocument();
  });

  it('renders all five operations links', () => {
    renderFooter();
    expect(screen.getByRole('link', { name: /lounge status/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /bookings/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /sessions & pricing/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /offers & discounts/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /known issues/i })).toBeInTheDocument();
  });
});
EOFcat > apps/web/lib/__tests__/Footer.spec.tsx << 'EOF'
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

  it('renders exactly four group headers', () => {
    renderFooter();
    const headers = screen.getAllByRole('heading', { level: 3 });
    expect(headers.map((h) => h.textContent)).toEqual([
      'Operations',
      'Players',
      'Company',
      'Legal',
    ]);
  });

  it('renders five links per group for anonymous users (playbook hidden)', () => {
    renderFooter();
    const operations = screen.getByRole('navigation', { name: 'Operations' });
    expect(within(operations).getAllByRole('link')).toHaveLength(5);

    const players = screen.getByRole('navigation', { name: 'Players' });
    expect(within(players).getAllByRole('link')).toHaveLength(5);

    const company = screen.getByRole('navigation', { name: 'Company' });
    // playbook is superadmin-gated, so 4 visible for anonymous
    expect(within(company).getAllByRole('link')).toHaveLength(4);

    const legal = screen.getByRole('navigation', { name: 'Legal' });
    expect(within(legal).getAllByRole('link')).toHaveLength(5);
  });

  it('shows the Lounge-in-a-Box playbook only for superadmin', () => {
    renderFooter('superadmin');
    expect(
      screen.getByRole('link', { name: /lounge-in-a-box playbook/i }),
    ).toBeInTheDocument();

    // re-render as player: playbook must be hidden
    renderFooter('player');
    expect(
      screen.queryByRole('link', { name: /lounge-in-a-box playbook/i }),
    ).not.toBeInTheDocument();
  });

  it('applies focus-visible ring classes and 44px target size to links', () => {
    renderFooter();
    const link = screen.getByRole('link', { name: /lounge status/i });
    expect(link.className).toContain('focus-visible:ring-2');
    expect(link.className).toContain('min-h-[44px]');
  });

  it('renders all five legal links', () => {
    renderFooter();
    expect(screen.getByRole('link', { name: /terms of service/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /privacy policy/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /refund policy/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /child protection/i })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /community guidelines & safety/i }),
    ).toBeInTheDocument();
  });

  it('renders all five operations links', () => {
    renderFooter();
    expect(screen.getByRole('link', { name: /lounge status/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /bookings/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /sessions & pricing/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /offers & discounts/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /known issues/i })).toBeInTheDocument();
  });
});
