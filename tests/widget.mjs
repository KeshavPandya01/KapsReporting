import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { extname } from 'node:path'
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const s = createServer((q, r) => { try { const f = q.url === '/' ? '/index.html' : q.url.split('?')[0]; r.setHeader('content-type', type[extname(f)] ?? 'application/octet-stream'); r.end(readFileSync('widget/dist' + f)) } catch { r.statusCode = 404; r.end() } }).listen(0, '127.0.0.1')
await new Promise((r) => s.on('listening', r))
const b = await chromium.launch({ channel: 'msedge' }), out = process.argv[2]
const ok = (n, v) => { console.log(v ? 'ok  ' : 'FAIL', n); if (!v) process.exitCode = 1 }
const p = await b.newPage({ viewport: { width: 420, height: 716 } }), errors = []
p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
await p.addInitScript(() => { window.calls = []; window.pywebview = { api: new Proxy({}, { get: (_, k) => (...a) => { window.calls.push([k, ...a]); return Promise.resolve() } }) } })
let net = false
await p.route('https://keshavpandya01.github.io/**', (r) => net ? r.continue() : r.abort())
await p.goto(`http://127.0.0.1:${s.address().port}/`)
await p.getByText('Today’s top news').click()
ok('offline says so', await p.getByText('Check your internet connection').isVisible())
await p.evaluate(() => widget.show(true, 0)); await p.waitForTimeout(300)
ok('offline voice says so', (await p.evaluate(() => calls.filter((c) => c[0] === 'read').at(-1)))?.[1][0].includes('could not load'))
await p.evaluate(() => widget.reading(-1))
net = true; errors.length = 0
await p.getByText('Try again').click(); await p.waitForSelector('.card li')
ok('five stories', await p.locator('.card li').count() === 5)
ok('all fit without scrolling', await p.evaluate(() => { const o = document.querySelector('ol'); return o.scrollHeight <= o.clientHeight }))
await p.getByText('Read aloud').click(); ok('reads five lines', (await p.evaluate(() => calls.filter((c) => c[0] === 'read').at(-1)))[1].length === 5)
await p.evaluate(() => widget.reading(2)); ok('marks the story being read', await p.locator('.card li').nth(2).getAttribute('aria-current') === 'true')
await p.getByText('Stop').click(); ok('stop', await p.evaluate(() => calls.at(-1)[0]) === 'stop')
await p.evaluate(() => widget.reading(-1)); ok('button returns', await p.getByText('Read aloud').isVisible())
const ids = []
for (let n = 0; n < 5; n++) { await p.locator('.card li button').nth(n).click(); ids.push(await p.evaluate(() => calls.at(-1)[1])) }
ok('story links are accepted by the shell', ids.every((i) => /^[\w-]{1,120}$/.test(i)))
await p.keyboard.press('Escape'); ok('Esc makes it small', await p.getByText('Today’s top news').isVisible())
ok('no errors', !errors.length); if (errors.length) console.log(errors)
const site = await b.newPage({ viewport: { width: 390, height: 844 } })
for (const id of ids) { await site.route('**goatcounter**', (r) => r.abort()); await site.goto('about:blank'); await site.goto(`https://keshavpandya01.github.io/KapsReporting/#${id}`); const h = await site.locator('.page h1, .page h2').first().textContent({ timeout: 8000 }).catch(() => ''); ok(`opens: ${h?.slice(0, 60)}`, h) }
await b.close(); s.close()
