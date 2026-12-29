import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/** Lists the built files, so the service worker can save them all for offline reading. */
const fileList: Plugin = {
  name: 'file-list',
  generateBundle(_, bundle) {
    const files = Object.keys(bundle).filter((f) => f.startsWith('assets/') && !f.endsWith('.woff')).map((f) => `/${f}`)
    this.emitFile({ type: 'asset', fileName: 'files.json', source: JSON.stringify([...files, '/manifest.webmanifest', '/icon-192.png']) })
  },
}

export default defineConfig({ plugins: [react(), fileList], test: { include: ['tests/**/*.test.ts'] } })
