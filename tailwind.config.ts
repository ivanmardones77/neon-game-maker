import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'monospace']
      },
      colors: {
        forge: {
          950: '#07080c',
          900: '#0e1017',
          850: '#141722',
          800: '#1b1f2e',
          700: '#272d42'
        }
      }
    }
  },
  plugins: []
};
export default config;
