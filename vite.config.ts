import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/** Lists the built files, so the service worker can save them all for offline reading. */
const fileList: Plugin = {
  name: 'file-list',
  generateBundle(_, bundle) {
    const files = Object.keys(bundle).filter((f) => f.startsWith('assets/') && !/\.(woff|webp)$/.test(f)) // stock photos are saved once they are seen
    this.emitFile({ type: 'asset', fileName: 'files.json', source: JSON.stringify([...files, 'manifest.webmanifest', 'icon-192.png']) })
  },
}

export default defineConfig({ base: './', plugins: [react(), fileList],
  build: { rolldownOptions: { input: process.argv.some((a) => a.includes('one-file')) ? 'index.html' : ['index.html', 'monitor.html'] } },
  test: { include: ['tests/**/*.test.ts'] } })
