// Draws the phone icons from the K mark. Run `node scripts/icons.mjs` after changing it.
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'msedge' })
for (const n of [192, 512]) {
  const p = await b.newPage({ viewport: { width: n, height: n } })
  await p.setContent(`<body style="margin:0;background:#1b1e24;display:grid;place-items:center;height:100vh"><svg width="${n * 0.56}" viewBox="0 0 24 24"><path d="M3 2h6v15.5H7.4L3 22z" fill="#eceef1"/><path d="M10.5 9 15.4 2h6.4l-6.2 7.75z" fill="#f08a80"/><path d="m10.5 10.5 5.1-.75 6.2 7.75h-6.4z" fill="#f08a80" opacity=".62"/></svg>`)
  await p.screenshot({ path: `public/icon-${n}.png` })
}
await b.close()
