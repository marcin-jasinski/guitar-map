import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { serviceWorker } from './pwa/precache'
import { fileOf, pageHtml, sitemap } from './seo/html'
import { HOME, PAGES, pageAt } from './src/lib/pages'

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

/** Writes one HTML file per page from the built `index.html`, and the sitemap (TICKET-046). */
function pages(): Plugin[] {
  return [
    {
      name: 'pages-dev',
      apply: 'serve',
      transformIndexHtml: (html, { originalUrl }) =>
        pageHtml(html, pageAt(new URL(originalUrl ?? '/', 'http://dev').pathname) ?? HOME),
    },
    {
      name: 'pages',
      apply: 'build',
      enforce: 'post', // with `order`, so that index.html is in the bundle already
      generateBundle: {
        order: 'post',
        handler(_, bundle) {
          const index = bundle['index.html']
          if (index?.type !== 'asset') this.error('index.html is not in the bundle')
          const template = String(index.source)
          index.source = pageHtml(template, HOME)
          for (const page of PAGES) {
            if (page !== HOME) this.emitFile({ type: 'asset', fileName: fileOf(page), source: pageHtml(template, page) })
          }
          this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap() })
        },
      },
    },
  ]
}

// https://vite.dev/config/
export default defineConfig({
  // The pages before the worker, which lists them.
  plugins: [svelte(), pages(), precache()],
  // e2e/ belongs to Playwright (npm run test:e2e).
  test: { include: ['src/**/*.test.ts', 'pwa/**/*.test.ts', 'seo/**/*.test.ts'] },
})
