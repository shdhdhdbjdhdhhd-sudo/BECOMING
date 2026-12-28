import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans Arabic"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        en: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        ar: ['"IBM Plex Sans Arabic"', 'system-ui', 'sans-serif'],
      },
      colors: {
        canvas: 'rgb(var(--bg-canvas) / <alpha-value>)',
        surface: 'rgb(var(--bg-surface) / <alpha-value>)',
        elevated: 'rgb(var(--bg-elevated) / <alpha-value>)',
        ink: 'rgb(var(--text-primary) / <alpha-value>)',
        muted: 'rgb(var(--text-muted) / <alpha-value>)',
        accent: 'rgb(var(--accent-primary) / <alpha-value>)',
        emeraldTech: 'rgb(var(--accent-emerald) / <alpha-value>)',
        cyanTech: 'rgb(var(--accent-cyan) / <alpha-value>)',
        amberTech: 'rgb(var(--accent-amber) / <alpha-value>)',
        borderSubtle: 'rgb(var(--border-subtle) / <alpha-value>)',
      },
    },
  },
  plugins: [],
};

export default config;
