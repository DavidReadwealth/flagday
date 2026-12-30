import type { Config } from 'tailwindcss';
import forms from '@tailwindcss/forms';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#1a1a2e', light: '#23233d', muted: '#4a4a68' },
        accent: { DEFAULT: '#e94560', dark: '#c9354e' },
        success: '#0f9b58',
        warning: '#f5a623',
        background: '#f8f9fa',
        border: '#e5e7eb',
        input: '#e5e7eb',
        ring: '#1a1a2e',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(26,26,46,0.08), 0 4px 12px rgba(26,26,46,0.04)',
      },
    },
  },
  plugins: [forms],
};
export default config;
