// SPDX-License-Identifier: MIT

// Single Tailwind theme source for invisioned-marketing (Tailwind v4 loads
// this via `@config` in globals.css; v4 cannot load a `.ts` config, so the
// previous `tailwind.config.ts` is superseded by this file).
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        luxora: {
          gold: '#D4AF37',
          light: '#F3E5AB',
          dark: '#AA820A',
        },
        obsidian: {
          void: '#0B0B0E',
          surface: '#121217',
          card: '#181820',
          border: '#242430',
        },
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Menlo', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
