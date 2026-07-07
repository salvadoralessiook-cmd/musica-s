/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './client/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui'] },
      colors: {
        aqua: {
          DEFAULT: '#66F1C2',
          secondary: '#48D8AF',
          accent: '#A8FFE2'
        },
        harmony: {
          bg: '#0C1013',
          panel: '#14191D',
          card: '#1A2127',
          border: '#2C353C',
          muted: '#B7C0C8'
        }
      },
      boxShadow: {
        glow: '0 0 32px rgba(102, 241, 194, .24)',
        lift: '0 18px 48px rgba(0, 0, 0, .35)'
      }
    }
  },
  plugins: []
};
