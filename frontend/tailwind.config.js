/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#000000',          // Bloomberg true black
        surface: '#0A0A0A',     // panel background
        elevated: '#111111',    // raised panel
        border: '#2A2A2A',      // hairline border
        gain: '#00CC44',        // terminal green
        loss: '#FF3333',        // terminal red
        muted: '#888888',       // secondary text
        text: '#FFFFFF',        // primary text (bright white)
        dim: '#CCCCCC',         // dimmed data text
        accent: '#FF6600',      // Bloomberg orange
        accent2: '#FF8533',     // lighter orange
        bluekey: '#4466AA',     // function key blue
      },
      boxShadow: {
        card: '0 0 0 1px #2A2A2A',
      },
      borderRadius: {
        DEFAULT: '0px',
        sm: '0px',
        md: '0px',
        lg: '2px',
        xl: '2px',
        '2xl': '2px',
        '3xl': '2px',
        full: '9999px',
      },
      fontFamily: {
        display: ['"Bebas Neue"', 'sans-serif'],
        mono: ['"IBM Plex Mono"', '"JetBrains Mono"', 'Consolas', 'monospace'],
      },
      animation: {
        blink: 'blink 2s ease-in-out infinite',
        ticker: 'ticker 60s linear infinite',
        'pulse-dot': 'pulseDot 1.6s ease-in-out infinite',
      },
      keyframes: {
        blink: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.25' },
        },
        ticker: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        pulseDot: {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.4', transform: 'scale(0.85)' },
        },
      },
    },
  },
  plugins: [],
}
