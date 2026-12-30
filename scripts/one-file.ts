// Packs the built app and its newest edition into dist-preview/one-file.html, for previews on a phone.
import { readFileSync, writeFileSync } from 'node:fs'
import { build } from 'vite'

await build({ logLevel: 'warn', build: { outDir: 'dist-preview', emptyOutDir: true, assetsInlineLimit: 1e9 } })
const dist = new URL('../dist-preview/', import.meta.url)
const read = (p: string) => readFileSync(new URL(p.replace(/^\.?\//, ''), dist), 'utf8')
const { days } = JSON.parse(read('content/index.json')) as { days: string[] }
const safe = (s: string) => s.replaceAll('</script', '<\\/script')
let html = read('index.html')
  .replace(/\s*<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g, '')
  .replace(/<link rel="stylesheet"[^>]*href="(\.?\/assets\/[^"]+)"[^>]*>/g, (_, f) => `<style>${read(f)}</style>`)
let code = ''
html = html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/, (_, f) => { code = read(f); return '' })
  .replace('</title>', () => '</title>\n    <meta name="claude:search" content="A phone-first daily tech news feed for developers, in a dark theme with code-style type and technology logos. Called Kaps Reporting, with Home, Browse, Search and Saved tabs. Home lists every story, saying what happened, what was affected and when. Every story has the same card, diagram and breakdown, and can be saved for later or shared with a link.">')
  .replace('</body>', () => `<script>window.__NEWS__={editions:[${days.slice(0, 7).map((d) => safe(read(`content/${d}.json`))).join(',')}],live:${safe(read('content/live.json'))},written:${safe(JSON.stringify(JSON.parse(read('content/written.json')).items))}}</script><script type="module">${safe(code)}</script></body>`)
writeFileSync(new URL('one-file.html', dist), html)
console.log(`dist-preview/one-file.html, ${Math.round(html.length / 1024)} KB`)
