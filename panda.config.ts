import { defineConfig, defineSemanticTokens } from "@pandacss/dev";

/**
 * Semantic colors → CSS variables from src/styles/theme.css (the theme
 * contract). Values are always `var(--color-…)`, so the SAME utility class
 * adapts when `data-theme` changes — components never carry theme logic.
 * After editing these keys run `bunx panda codegen`.
 */
const semanticColors = defineSemanticTokens.colors({
  // backgrounds
  'bg-page': { value: 'var(--color-bg-page)' },
  'bg-surface': { value: 'var(--color-bg-surface)' },
  'bg-surface-2': { value: 'var(--color-bg-surface-2)' },
  'bg-hover': { value: 'var(--color-bg-hover)' },
  'bg-navbar': { value: 'var(--color-bg-navbar)' },
  'bg-footer-hover': { value: 'var(--color-bg-footer-hover)' },
  'bg-matrix': { value: 'var(--color-bg-matrix)' },

  // text
  'text-strong': { value: 'var(--color-text-strong)' },
  'text-primary': { value: 'var(--color-text-primary)' },
  'text-secondary': { value: 'var(--color-text-secondary)' },
  'text-muted': { value: 'var(--color-text-muted)' },
  'text-subtle': { value: 'var(--color-text-subtle)' },
  'text-on-accent': { value: 'var(--color-text-on-accent)' },

  // accents
  'accent-heading': { value: 'var(--color-accent-heading)' },
  'accent-link': { value: 'var(--color-accent-link)' },
  'accent-warm': { value: 'var(--color-accent-warm)' },
  'accent-cool': { value: 'var(--color-accent-cool)' },
  'focus': { value: 'var(--color-focus)' },

  // borders
  'border-strong': { value: 'var(--color-border-strong)' },
  'border-subtle': { value: 'var(--color-border-subtle)' },
  'border-input': { value: 'var(--color-border-input)' },
  'border-navbar': { value: 'var(--color-border-navbar)' },
  'border-navbar-inner': { value: 'var(--color-border-navbar-inner)' },

  // status
  'success': { value: 'var(--color-success)' },
  'error': { value: 'var(--color-error)' },
});

const semanticShadows = defineSemanticTokens.shadows({
  'navbar': { value: 'var(--shadow-navbar)' },
});

export default defineConfig({
  // Whether to use css reset
  preflight: true,

  // Where to look for your css declarations
  include: ["./src/**/*.{js,jsx,ts,tsx,astro}", "./pages/**/*.{js,jsx,ts,tsx,astro}"],

  // Files to exclude
  exclude: [],

  // Useful for theme customization
  theme: {
    extend: {
      tokens: {
        fonts: {
          ubuntu_bold: { value: 'var(--font-ubuntu-bold), sans-serif' },
          ubuntu_bold_italic: { value: 'var(--font-ubuntu-bold-italic), sans-serif' },
          ubuntu_italic: { value: 'var(--font-ubuntu-italic), sans-serif' },
          ubuntu_light: { value: 'var(--font-ubuntu-light), sans-serif' },
          ubuntu_light_italic: { value: 'var(--font-ubuntu-italic), sans-serif' },
          ubuntu_medium: { value: 'var(--font-ubuntu-medium), sans-serif' },
          ubuntu_medium_italic: { value: 'var(--font-ubuntu-medium-italic), sans-serif' },
          ubuntu_regular: { value: 'var(--font-ubuntu-regular), sans-serif' },
        }
      },
      breakpoints: {
        xsm: '345px',
        sm: '640px',
        md: '768px',
        lg: '1024px',
        xl: '1280px',
        '2xl': '1536px'
      },
      semanticTokens: {
        colors: semanticColors,
        shadows: semanticShadows,
      },
    },
  },

  // The output directory for your css system
  outdir: "styled-system",
});
