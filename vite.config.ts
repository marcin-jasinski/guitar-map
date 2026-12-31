import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { serviceWorker } from './pwa/precache'

/** Emits `sw.js`, which stores the whole app for use offline (TICKET-044). */
function precache(): Plugin {
  let publicDir: string
  return {
    name: 'precache',
    apply: 'build',
    enforce: 'post', // with `order`, so that index.html is in the bundle already
    configResolved(config) {
      publicDir = config.publicDir
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const files = new Map<string, string | Uint8Array>()
        // Vite copies public/ by itself, so its files are never in the bundle.
        for (const name of readdirSync(publicDir, { recursive: true, encoding: 'utf8' })) {
          const path = join(publicDir, name)
          if (statSync(path).isFile()) files.set(name.replaceAll('\\', '/'), readFileSync(path))
        }
        for (const file of Object.values(bundle)) {
          files.set(file.fileName, file.type === 'chunk' ? file.code : file.source)
        }
        const template = readFileSync(join(import.meta.dirname, 'pwa/sw.js'), 'utf8')
        this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorker(files, template) })
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [svelte(), precache()],
  // e2e/ belongs to Playwright (npm run test:e2e).
  test: { include: ['src/**/*.test.ts', 'pwa/**/*.test.ts'] },
})
