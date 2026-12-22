import type { Config } from 'tailwindcss';

/**
 * Blazing Gadgets Hub design tokens.
 *
 * Inspired by the reference stores studied for this redesign:
 *  - Correct Gadgets: white surfaces, hairline borders, Inter + Space Grotesk,
 *    brand scale with 50–900 ramps, rounded-md/xl tiles, subtle maroon accent.
 *  - Ben Gadgets: trust-first homepage rhythm and clean category blocks.
 *  - Kara: dense, organised navigation and category discovery.
 *
 * Palette is unchanged: royal purple + champagne gold on a clean white canvas.
 * `brand` and `ink` are structural aliases that point at the same royal purple
 * ramp and charcoal/lavender ink ramp, so the redesigned components keep the
 * existing brand colours.
 */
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
        /* Royal purple ramp (brand accent — unchanged) */
        brand: {
          50: '#F7F3FC',
          100: '#F1EBF8',
          200: '#E3D6F5',
          300: '#CDB6E8',
          400: '#A97FDA',
          500: '#8351C2',
          600: '#5B2E91',
          700: '#4A2478',
          800: '#3E1D6B',
          900: '#2E1654',
          DEFAULT: '#5B2E91',
        },
        /* Ink — charcoal + lavender-grey typography/surfaces */
        ink: {
          50: '#F8F6FB',
          100: '#EAE4F2',
          200: '#DBD2E7',
          300: '#BFB3D1',
          400: '#8E849C',
          500: '#6B6475',
          600: '#544C60',
          700: '#3D364A',
          800: '#2B2434',
          900: '#1F1B24',
          DEFAULT: '#1F1B24',
        },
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
        sans: ['var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: [
          'var(--font-space-grotesk)',
          'var(--font-inter)',
          'ui-sans-serif',
          'system-ui',
          'sans-serif',
        ],
        logo: ['var(--font-space-grotesk)', 'var(--font-inter)', 'system-ui', 'sans-serif'],
        ui: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        label: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-space-grotesk)', 'var(--font-inter)', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        hero: ['clamp(2rem, 4.4vw, 3.5rem)', { lineHeight: '1.05', letterSpacing: '-0.03em' }],
        section: ['clamp(1.5rem, 2.4vw, 2.125rem)', { lineHeight: '1.15', letterSpacing: '-0.02em' }],
      },
      boxShadow: {
        card: '0 1px 2px rgba(31,27,36,0.04), 0 8px 24px rgba(31,27,36,0.05)',
        'card-hover': '0 6px 18px rgba(31,27,36,0.08), 0 18px 40px rgba(91,46,145,0.08)',
        header: '0 1px 0 rgba(31,27,36,0.06), 0 6px 20px rgba(31,27,36,0.04)',
        glow: '0 0 20px -5px rgba(91,46,145,0.55)',
      },
      maxWidth: {
        container: '1320px',
      },
      height: {
        13: '3.25rem',
      },
      borderRadius: {
        '2xl': '1rem',
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        floatY: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pop: {
          '0%': { transform: 'scale(0.6)', opacity: '0' },
          '70%': { transform: 'scale(1.08)', opacity: '1' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        pulseRing: {
          '0%': { boxShadow: '0 0 0 0 rgba(91,46,145,0.45)' },
          '70%': { boxShadow: '0 0 0 10px rgba(91,46,145,0)' },
          '100%': { boxShadow: '0 0 0 0 rgba(91,46,145,0)' },
        },
      },
      animation: {
        marquee: 'marquee 32s linear infinite',
        shimmer: 'shimmer 1.8s linear infinite',
        'float-y': 'floatY 6s ease-in-out infinite',
        'fade-up': 'fadeUp 0.5s cubic-bezier(0.22, 1, 0.36, 1) both',
        pop: 'pop 0.35s cubic-bezier(0.22, 1, 0.36, 1) both',
        'pulse-ring': 'pulseRing 2s ease-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
