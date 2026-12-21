import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        white: '#FFFFFF',
        royal_purple: {
          DEFAULT: '#5B2E91',
          hover: '#4A2478',
          dark: '#3E1D6B',
          soft: '#F1EBF8',
        },
        champagne_gold: {
          DEFAULT: '#D4AF37',
          soft: '#F8EFD3',
        },
        soft_lavender_grey: {
          DEFAULT: '#F4F1F8',
          deep: '#EAE4F2',
        },
        dark_charcoal: '#1F1B24',
        background: {
          primary: '#FFFFFF',
          secondary: '#F4F1F8',
          lavender: '#F8F6FB',
        },
        text: {
          primary: '#1F1B24',
          secondary: '#6B6475',
        },
        accent: {
          DEFAULT: '#5B2E91',
          hover: '#4A2478',
        },
        border: {
          subtle: 'rgba(31,27,36,0.08)',
        },
        destructive: '#DC2626',
        success: '#15803D',
        warning: '#B45309',
        admin: {
          sidebar: '#FFFFFF',
          content: '#F8F6FB',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        display: ['var(--font-manrope)', 'var(--font-inter)', 'system-ui', 'sans-serif'],
        // Legacy alias so existing admin screens keep a consistent display face.
        serif: ['var(--font-manrope)', 'var(--font-inter)', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        'hero': ['clamp(2.5rem, 4.2vw, 4rem)', { lineHeight: '1.08', letterSpacing: '-0.02em' }],
        'section': ['clamp(1.75rem, 2.6vw, 2.5rem)', { lineHeight: '1.15', letterSpacing: '-0.01em' }],
      },
      boxShadow: {
        card: '0 1px 2px rgba(31,27,36,0.04), 0 8px 24px rgba(31,27,36,0.05)',
        'card-hover': '0 6px 18px rgba(31,27,36,0.08), 0 18px 40px rgba(91,46,145,0.08)',
        header: '0 1px 0 rgba(31,27,36,0.06), 0 6px 20px rgba(31,27,36,0.04)',
      },
      maxWidth: {
        container: '1440px',
      },
      height: {
        13: '3.25rem',
      },
      borderRadius: {
        '2xl': '1rem',
      },
    },
  },
  plugins: [],
};

export default config;
