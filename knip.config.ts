import type { KnipConfig } from 'knip'

export default {
  entry: ['scripts/*.mjs', 'pncat.config.ts'],
  // UnoCSS resolves icon collections from class names; ESLint loads formatters dynamically.
  ignoreDependencies: ['@iconify-json/lucide', 'eslint-plugin-format', '@unocss/eslint-plugin'],
} satisfies KnipConfig
