/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          void: '#050507',
          smoke: '#0D0D11',
        },
        camelot: {
          gold: '#D4AF37',
          violet: '#9D4EDD',
          cyan: '#00E5FF',
        },
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        mono: ['Fira Code', 'monospace'],
      },
    },
  },
  plugins: [],
};
