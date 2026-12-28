import { defineConfig } from 'vitest/config'
import { svelte } from '@sveltejs/vite-plugin-svelte'

// https://vite.dev/config/
export default defineConfig({
  plugins: [svelte()],
  // e2e/ belongs to Playwright (npm run test:e2e).
  test: { include: ['src/**/*.test.ts'] },
})
