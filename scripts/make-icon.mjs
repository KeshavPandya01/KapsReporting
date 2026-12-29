// Draws the app icon: a path that stops at a line, like the breach diagram. Run once; the result is committed.
import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: 'msedge' })
for (const size of [192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<body style="margin:0;background:#1b1e24"><svg viewBox="0 0 100 100" width="${size}" height="${size}" style="display:block">
    <path d="M50 24V66" stroke="#f08a80" stroke-width="4"/><g fill="#1b1e24" stroke="#f08a80" stroke-width="4"><circle cx="50" cy="26" r="7"/><circle cx="50" cy="48" r="7"/></g>
    <path d="M27 70H73" stroke="#eceef1" stroke-width="6" stroke-linecap="round"/></svg>`)
  await page.screenshot({ path: `public/icon-${size}.png` })
}
await browser.close()
