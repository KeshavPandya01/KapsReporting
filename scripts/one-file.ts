// Packs the built app and its newest edition into dist-preview/one-file.html, for previews on a phone.
import { readFileSync, writeFileSync } from 'node:fs'
import { build } from 'vite'

await build({ logLevel: 'warn', build: { outDir: 'dist-preview', emptyOutDir: true, assetsInlineLimit: 1e9 } })
const dist = new URL('../dist-preview/', import.meta.url)
const read = (p: string) => readFileSync(new URL(p.replace(/^\.?\//, ''), dist), 'utf8')
const { latest } = JSON.parse(read('content/index.json'))
const safe = (s: string) => s.replaceAll('</script', '<\\/script')
let html = read('index.html')
  .replace(/\s*<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g, '')
  .replace(/<link rel="stylesheet"[^>]*href="(\.?\/assets\/[^"]+)"[^>]*>/g, (_, f) => `<style>${read(f)}</style>`)
let code = ''
html = html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/, (_, f) => { code = read(f); return '' })
  .replace('</title>', () => '</title>\n    <meta name="claude:search" content="A phone-first daily tech news feed for developers, in a dark theme with code-style type and technology logos. It opens on the top stories, saying what happened, what was affected and when. Swipe through them, open one for a layer-by-layer breakdown, then keep going through the last seven days of advisories, outages and news.">')
  .replace('</body>', () => `<script>window.__EDITION__=${safe(read(`content/${latest}.json`))};window.__LIVE__=${safe(read('content/live.json'))}</script><script type="module">${safe(code)}</script></body>`)
writeFileSync(new URL('one-file.html', dist), html)
console.log(`dist-preview/one-file.html, ${Math.round(html.length / 1024)} KB`)
