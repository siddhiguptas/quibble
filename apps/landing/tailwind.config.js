/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: '#08080A',
        card: '#121216',
        ink: {
          DEFAULT: '#FFFFFF',
          muted: '#8E8E98',
          faint: '#4A4A52',
        },
        cyber: {
          bg: '#08080A',
          surface: '#111114',
          elevated: '#17171C',
          card: '#131317',
          lime: '#CCFF00',
          'lime-hover': '#B8E600',
          border: 'rgba(255, 255, 255, 0.1)',
          'border-active': 'rgba(204, 255, 0, 0.4)',
        },
        pastel: {
          periwinkle: '#3B82F6',
          mint: '#10B981',
          yellow: '#CCFF00',
          pink: '#F43F5E',
          mustard: '#F59E0B',
          purple: '#8B5CF6',
          peach: '#FB923C',
          tangerine: '#FF5630',
        },
        mascot: {
          quibble: '#3B6CF6',
          clause: '#FF7A2F',
          slouch: '#18B87A',
          dread: '#7C4DFF',
          relay: '#FFC82C',
        },
        brand: {
          cobalt: '#3B82F6',
          lime: '#CCFF00',
        }
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'sans-serif'],
        sans: ['"Bricolage Grotesque"', 'sans-serif'],
        serif: ['"Instrument Serif"', 'serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      letterSpacing: {
        tighter: '-0.035em',
        tightest: '-0.05em',
      },
      boxShadow: {
        sticker: '0 4px 0 #000000',
        'sticker-lg': '0 8px 0 #000000',
        'sticker-sm': '0 2px 0 #000000',
        'neon-lime': '0 0 20px rgba(204, 255, 0, 0.35)',
        'neon-blue': '0 0 20px rgba(59, 130, 246, 0.35)',
        elevated: '0 12px 32px -8px rgba(0, 0, 0, 0.6), 0 4px 12px -2px rgba(0, 0, 0, 0.4)',
      },
    },
  },
  plugins: [],
}
