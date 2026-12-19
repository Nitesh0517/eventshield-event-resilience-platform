/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#111719',
        'surface-2': '#192124',
        graphite: '#20292C',
        elevated: '#273235',
        ivory: '#F0EDE5',
        muted: '#9AA8A8',
        orange: {
          signal: '#F26A38',
          hover: '#ff7d4d',
        },
        teal: {
          ops: '#5F9990',
          deep: '#416e67',
        },
        warn: '#E8B84D',
        crit: '#D94B45',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        panel: '0 10px 30px rgba(0,0,0,0.42)',
        elevated: '0 18px 44px rgba(0,0,0,0.52)',
      },
    },
  },
  plugins: [],
};
