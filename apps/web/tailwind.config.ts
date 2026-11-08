import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          emerald: '#102D24', // Deep Emerald
          action: '#16A36A',  // Action Green
          gold: '#F4B942',    // Gold
          bg: '#F4F7F5',      // Light Background
          white: '#FFFFFF',
          dark: '#17221D',    // Dark Text
          surface: '#EAEFEA', // Slightly tinted secondary surface
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Noto Sans Devanagari',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};

export default config;
