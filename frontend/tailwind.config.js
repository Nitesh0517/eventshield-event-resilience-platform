/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#15191B',
        graphite: '#202629',
        'graphite-light': '#293135',
        ivory: '#F0EDE5',
        orange: {
          signal: '#F26A38',
          hover: '#ff7d4d',
        },
        teal: {
          ops: '#5F9990',
          deep: '#416e67',
        },
        steel: '#778187',
        warn: '#E8B84D',
        crit: '#D94B45',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        panel: '0 10px 30px rgba(0,0,0,0.35)',
        glow: '0 0 24px rgba(242,106,56,0.22)',
        tealGlow: '0 0 20px rgba(95,153,144,0.22)',
      },
    },
  },
  plugins: [],
};
