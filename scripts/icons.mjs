// Draws the phone icons from the K mark. Run `node scripts/icons.mjs` after changing it.
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'msedge' })
for (const n of [192, 512]) {
  const p = await b.newPage({ viewport: { width: n, height: n } })
  await p.setContent(`<body style="margin:0;background:#1b1e24;display:grid;place-items:center;height:100vh"><svg width="${n * 0.5}" viewBox="0 0 24 24" fill="none" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18.5 3.5 7.5 12l11 8.5" stroke="#f08a80"/><path d="M5 3.5v17" stroke="#eceef1"/></svg>`)
  await p.screenshot({ path: `public/icon-${n}.png` })
}
await b.close()
