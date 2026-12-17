import type { Config } from 'tailwindcss';
import containerQueries from '@tailwindcss/container-queries';
import typography from '@tailwindcss/typography';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],
  theme: {
    screens: {
      xs: '480px',
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
      '2xl': '1536px',
      '3xl': '1920px',
      '4xl': '2560px',
    },
    extend: {
      colors: {
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        station: {
          active: 'hsl(var(--pos-station-active))',
          idle: 'hsl(var(--pos-station-idle))',
          maintenance: 'hsl(var(--pos-station-maintenance))',
        },
        payment: {
          mpesa: 'hsl(var(--pos-payment-mpesa))',
          cash: 'hsl(var(--pos-payment-cash))',
          split: 'hsl(var(--pos-payment-split))',
        },
        variance: {
          negative: 'hsl(var(--pos-variance-negative))',
          positive: 'hsl(var(--pos-variance-positive))',
        },
      },
      maxWidth: {
        'pos-screen': '2560px',
      },
      fontSize: {
        'fluid-xs': 'clamp(0.75rem, 0.7rem + 0.25vw, 0.875rem)',
        'fluid-sm': 'clamp(0.875rem, 0.8rem + 0.35vw, 1rem)',
        'fluid-base': 'clamp(1rem, 0.9rem + 0.5vw, 1.125rem)',
        'fluid-lg': 'clamp(1.125rem, 1rem + 0.6vw, 1.25rem)',
        'fluid-xl': 'clamp(1.25rem, 1.1rem + 0.75vw, 1.5rem)',
        'fluid-2xl': 'clamp(1.5rem, 1.3rem + 1vw, 2rem)',
        'fluid-3xl': 'clamp(1.875rem, 1.6rem + 1.4vw, 2.5rem)',
        'fluid-4xl': 'clamp(2.5rem, 2rem + 2.5vw, 4rem)',
        'pos-display': 'clamp(1.75rem, 1.4rem + 1.75vw, 2.75rem)',
        'pos-body': 'clamp(1rem, 0.95rem + 0.25vw, 1.125rem)',
        'pos-caption': 'clamp(0.75rem, 0.7rem + 0.2vw, 0.875rem)',
      },
    },
  },
  plugins: [containerQueries, typography],
};
export default config;
