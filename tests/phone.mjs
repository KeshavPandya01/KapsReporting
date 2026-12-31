// Uses the built app the way a phone would. Run `npm run build` first.
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { randomUUID } from 'node:crypto'
import { seal } from '../src/monitor/lock.ts'

const server = await preview({ preview: { port: 4179, strictPort: true }, logLevel: 'error' })
const url = 'http://localhost:4179/'
const browser = await chromium.launch({ channel: 'msedge' })
mkdirSync('test-results', { recursive: true })
const problems = []
const check = (name, ok, got = '') => { if (!ok) problems.push(`${name} ${got}`) }
const text = (p, s) => p.locator(s).innerText()

// Pictures come from news sites. The checks use a stand-in, so they don't depend on those sites or load them.
const photo = (w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#47a"/></svg>`
const outside = (u) => u.protocol === 'https:' && !/github|goatcounter/.test(u.hostname)
async function visit(name, options, steps) {
  const context = await browser.newContext(options)
  await context.route(outside, (r) => r.fulfill({ contentType: 'image/svg+xml', body: photo(1200, 630) }))
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`))
  try { await steps(page, context) } catch (e) { problems.push(`${name}: ${e.message.split('\n')[0]}`) }
  await context.close()
}
const list = '#home li'
const tab = (p, name) => p.getByRole('navigation').getByRole('button', { name, exact: true }).click()
const start = async (p) => { await p.goto(url); await p.waitForSelector(list); await p.evaluate(() => document.fonts.ready) }

const walk = (name, width, height) => visit(name, { viewport: { width, height }, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'] }, async (p) => {
  await p.addInitScript(() => { delete Navigator.prototype.share }) // the share sheet belongs to the phone, so test the copy
  await start(p)
  const count = () => text(p, '.count')
  const total = parseInt(await text(p, '#home .dim'))
  check(`${name} opens on home`, total > 20 && await p.locator(list).count() >= 12)
  check(`${name} shows the name`, (await text(p, '.bar h1')) === 'Kaps Reporting')
  check(`${name} every headline has a cover, what was affected and when`, await p.evaluate(() => [...document.querySelectorAll('#home li')].every((li) => (li.querySelector('.cover .photo') || (li.querySelector('.cover .art path') && li.querySelector('.logos .icon'))) && li.querySelector('.who').textContent && li.querySelector('.meta').lastChild.textContent)))
  check(`${name} headlines are not too wide`, await p.evaluate(() => { const x = document.querySelector('#home'); return x.scrollWidth <= x.clientWidth }))
  await p.screenshot({ path: `test-results/${name}-headlines.png` })
  const scroll = async (by) => { await p.evaluate(async (d) => { for (let i = 0; i < 10; i++) { document.querySelector('#home').scrollBy(0, d / 10); await new Promise((r) => setTimeout(r, 30)) } }, by); await p.waitForTimeout(350) }
  const top = () => p.evaluate(() => Math.round(document.querySelector('#home .tools').getBoundingClientRect().top))
  for (let i = 0; i < 4; i++) await scroll(1200)
  check(`${name} loads more by itself`, await p.locator(list).count() >= 36, String(await p.locator(list).count()))
  check(`${name} filters leave on the way down`, await top() < 10, String(await top()))
  await scroll(-120)
  check(`${name} filters return on the way up`, await top() === 54, String(await top()))
  await p.screenshot({ path: `test-results/${name}-up.png` })
  await p.locator('#home').getByRole('button', { name: 'AI', exact: true }).click()
  await p.waitForTimeout(500)
  check(`${name} a filter starts from its first story`, await p.evaluate(() => document.querySelector('#home').scrollTop) === 0)
  check(`${name} the chosen filter is in view`, await p.evaluate(() => { const b = document.querySelector('#home .picks [aria-pressed=true]').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth }))
  await p.locator('#home').getByRole('button', { name: 'All', exact: true }).click()
  await p.locator('#home').getByRole('button', { name: '24 hours', exact: true }).click()
  await p.waitForTimeout(150)
  check(`${name} filters to 24 hours`, await p.getByText('in the last 24 hours').count() === 1)
  await p.locator('#home').getByRole('button', { name: '24 hours', exact: true }).click()
  await tab(p, 'Saved')
  check(`${name} explains an empty saved list`, await p.getByText('Nothing saved yet').isVisible())
  await tab(p, 'Search')
  const box = p.getByRole('searchbox', { name: 'Search the news' })
  check(`${name} search is ready to type`, await box.evaluate((x) => x === document.activeElement))
  await box.fill('openssh')
  await p.waitForTimeout(150)
  check(`${name} search finds a story`, (await p.locator('#search li strong').allInnerTexts()).some((t) => t.includes('OpenSSH')))
  await p.screenshot({ path: `test-results/${name}-search.png` })
  await box.fill('zzqqxx')
  await p.waitForTimeout(150)
  check(`${name} says when nothing matches`, await p.getByText('No stories about “zzqqxx”').count() === 1 && await p.locator('#search li').count() === 0)
  await box.fill('')
  await p.goBack()
  check(`${name} back returns to the last tab`, await p.getByText('Nothing saved yet').isVisible())
  await tab(p, 'Home')
  await p.evaluate(() => document.querySelector('#home').scrollTo(0, 300))
  await p.locator('#home li button').nth(3).click()
  await p.waitForTimeout(450)
  check(`${name} headline opens its breakdown`, await p.locator('.page.open').count() === 1)
  await p.goBack()
  await p.waitForTimeout(450)
  check(`${name} home keeps its place`, await p.evaluate(() => document.querySelector('#home').scrollTop) > 100)
  await tab(p, 'Browse')
  check(`${name} browse opens the swipe view`, await p.locator('.story').first().isVisible() && await p.evaluate(() => document.querySelector('#home').getBoundingClientRect().right <= 1))
  await p.waitForTimeout(300)
  const left = total - 1 // the breakdown opened from home counts as seen
  const swiped = []
  for (let i = 0; i < 5; i++) {
    check(`${name} counter ${i}`, (await count()) === `${i + 1}/${left}`, await count())
    await p.waitForTimeout(900)
    await p.screenshot({ path: `test-results/${name}-${i}.png` })
    const card = p.locator('.story').nth(i)
    const title = await card.locator('h2').innerText()
    swiped.push(title)
    if (i === 0) {
      await card.getByRole('button', { name: 'Save' }).click()
      check(`${name} says saved`, await card.getByRole('button', { name: 'Saved' }).getAttribute('aria-pressed') === 'true')
      await card.getByRole('button', { name: 'Share' }).click()
      await p.waitForTimeout(150)
      const link = await p.evaluate(() => navigator.clipboard.readText()).catch(() => '')
      if (link) check(`${name} copies a story link`, /\/s\/[a-z0-9-]+\.html$/.test(link), link)
    }
    await card.locator('.more').click()
    await p.waitForTimeout(450)
    check(`${name} breakdown ${i} is the same story`, (await text(p, '.page.open article h1')) === title)
    check(`${name} breakdown ${i} answers the five questions`, await p.locator('.page .qa dt').count() === 5 && await p.locator('.page .fig').count() === 1)
    if (i < 2) await p.screenshot({ path: `test-results/${name}-page-${i}.png` })
    if (i % 2) await p.goBack(); else await p.getByRole('button', { name: 'Back', exact: true }).click()
    await p.waitForTimeout(450)
    check(`${name} breakdown ${i} closes`, await p.evaluate(() => getComputedStyle(document.querySelector('.page')).visibility === 'hidden' && document.activeElement?.className === 'more'))
    await p.keyboard.press('ArrowDown')
    await p.waitForTimeout(700)
  }
  // A refresh brings new stories, and the seen ones can still be searched.
  await p.waitForTimeout(700)
  const sixth = await p.locator('.story').nth(5).locator('h2').innerText()
  await p.reload(); await p.waitForSelector('.story h2'); await p.waitForTimeout(300)
  const again = await p.locator('.story h2').allInnerTexts()
  check(`${name} seen stories stay away after a refresh`, !again.some((t) => [...swiped, sixth].includes(t)) && (await count()) === `1/${left - 6}`, `${await count()} of ${left}`)
  await tab(p, 'Search'); await box.fill(swiped[0]); await p.waitForTimeout(200)
  check(`${name} seen stories can be searched`, (await p.locator('#search li strong').allInnerTexts()).includes(swiped[0]))
  await box.fill(''); await tab(p, 'Browse'); await p.waitForTimeout(300)
  const have = await p.locator('.story').count()
  await p.evaluate(async (n) => { for (let i = 5; i < n + 40; i++) { const all = document.querySelectorAll('.story'); (all[i] ?? all[all.length - 2]).scrollIntoView(); await new Promise((r) => setTimeout(r, 60)) } }, have)
  check(`${name} keeps loading more`, await p.locator('.story').count() >= have + 24, String(await p.locator('.story').count()))
  const tall = await p.evaluate(() => [...document.querySelectorAll('.story')].filter((s) => s.offsetHeight > s.parentElement.clientHeight + 1 || s.scrollWidth > s.clientWidth).map((s) => s.querySelector('h2').textContent))
  check(`${name} every card fits the screen`, tall.length === 0, tall.join(' | '))
  const tiny = await p.evaluate(() => [...document.querySelectorAll('.story:not(.end)')].filter((s) => { const c = s.querySelector('.cover'), k = c.querySelector('.kind').getBoundingClientRect(), l = c.querySelector('.logos .icon')?.getBoundingClientRect(); return c.offsetHeight < 120 || (l && l.bottom > k.top + 10 && l.left < k.right - 4) }).map((s) => `${s.querySelector('.cover').offsetHeight} ${s.querySelector('h2').textContent}`))
  check(`${name} every cover has room for its logo`, tiny.length === 0, tiny.join(' | '))
  await p.waitForTimeout(700) // long enough for the last card to count as seen
  await tab(p, 'Browse')
  await p.waitForTimeout(1500)
  const now = await count()
  check(`${name} tapping browse again brings new stories`, now === 'done' || (/^1\//.test(now) && parseInt(now.split('/')[1]) < left - 6), now)
  await p.getByRole('button', { name: 'Kaps Reporting' }).click()
  check(`${name} the name leads home`, await p.locator(list).first().isVisible())
  await p.reload(); await p.waitForSelector(list)
  await tab(p, 'Saved')
  check(`${name} keeps saved stories`, await p.locator('#saved li').count() === 1)
  check(`${name} logos load`, await p.evaluate(() => [...document.querySelectorAll('img:not(.photo, .glow)')].every((x) => x.naturalWidth > 0)))
})

try {
  await Promise.all([
    walk('phone', 390, 844), walk('small', 360, 640), walk('desktop', 1440, 900),
    visit('offline', { viewport: { width: 390, height: 844 } }, async (p, c) => {
      await start(p)
      await p.evaluate(() => navigator.serviceWorker.ready)
      await p.waitForFunction(async () => (await (await caches.open('dev-news-v8')).keys()).some((r) => r.url.includes('/content/2')), null, { timeout: 8000 })
      await p.waitForTimeout(600)
      await c.setOffline(true)
      await p.reload()
      await p.waitForSelector(list, { timeout: 5000 })
      check('offline logos', await p.evaluate(() => [...document.querySelectorAll('img:not(.photo, .glow)')].every((x) => x.complete && x.naturalWidth > 0)))
    }),
    visit('failure', { viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }, async (p) => {
      await p.route('**/content/**', (r) => r.abort())
      await p.goto(url)
      await p.getByText('didn’t load').waitFor({ timeout: 5000 })
      await p.unroute('**/content/**')
      await p.getByRole('button', { name: 'Try again' }).click()
      await p.waitForSelector(list, { timeout: 5000 })
    }),
    visit('link', { viewport: { width: 390, height: 844 } }, async (p) => {
      await p.goto(`${url}#openssh-10-7`)
      await p.waitForSelector('.page.open')
      check('direct link', (await text(p, 'article h1')).includes('OpenSSH'))
      await p.getByRole('button', { name: 'Back', exact: true }).click()
      await p.waitForTimeout(450)
      check('direct link closes', await p.locator('.page.open').count() === 0)
    }),
    ...['broken', 'tiny', 'no'].map((how) => visit(`${how} pictures`, { viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }, async (p) => {
      await p.route(outside, (r) => how !== 'tiny' ? r.abort() : r.fulfill({ contentType: 'image/svg+xml', body: photo(120, 120) }))
      if (how === 'no') await p.route('**/*.webp', (r) => r.abort())
      await start(p); await p.waitForTimeout(900)
      if (how !== 'no') check(`${how} pictures become stock photos`, await p.evaluate(() => { const seen = [...document.querySelectorAll('#home .cover')].slice(0, 5); return seen.every((c) => c.classList.contains('shown') && /\.webp$/.test(c.querySelector('.photo').src)) && seen[0].querySelector('.from').textContent === 'Stock photo' }))
      else check(`${how} pictures become drawings`, await p.evaluate(() => { const seen = [...document.querySelectorAll('#home .cover')].slice(0, 5); return seen.every((c) => c.classList.contains('drawn') && c.querySelector('.art path')) }))
    })),
    ...[[390, 844], [320, 568]].map(([width, height]) => visit(`swipe ${width}`, { viewport: { width, height }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }, async (p, c) => {
      await start(p)
      const n = `swipe ${width}`, cdp = await c.newCDPSession(p)
      const drag = async (x, y, dx, dy, lift = true) => {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
        for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / 12, y: y + dy * i / 12 }] }); await p.waitForTimeout(12) }
        if (Math.abs(dx) < width * .2 && !dy) for (let i = 0; i < 12; i++) { await p.waitForTimeout(25); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx + i % 2, y }] }) } // a slow move, not a flick
        if (lift) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(750) }
      }
      const at = () => p.evaluate(() => ({ tab: document.querySelector('.tabs [aria-current]').textContent, live: [...document.querySelectorAll('.view')].filter((v) => !v.inert).map((v) => v.id).join(), x: document.querySelector('.views').scrollLeft / innerWidth, hash: location.hash }))
      const is = async (what, name, x) => { const a = await at(); check(`${n} ${what}`, a.tab === name && a.live === name.toLowerCase() && Math.abs(a.x - x) < .02, JSON.stringify(a)) }
      const mid = height * .6, far = width * .85, go = -width * .7
      await drag(far, mid, go, 0, false)
      check(`${n} follows the finger`, await p.evaluate(() => { const x = document.querySelector('.views').scrollLeft / innerWidth; return x > .4 && x < .9 }))
      await p.screenshot({ path: `test-results/swipe-${width}.png` })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(750)
      await is('home to browse', 'Browse', 1)
      const title = await p.locator('.story h2').first().innerText()
      await drag(width / 2, height * .8, 0, -height * .55)
      await is('up and down stays in browse', 'Browse', 1)
      check(`${n} up shows the next story`, (await text(p, '.count')).startsWith('2/'), await text(p, '.count'))
      await drag(far, mid, go, 0); await is('browse to search', 'Search', 2)
      await drag(far, mid, go, 0); await is('search to saved', 'Saved', 3)
      await drag(far, mid, go, 0); await is('nothing after saved', 'Saved', 3)
      await drag(width * .15, mid, -go, 0); await is('and back', 'Search', 2)
      await p.goBack(); await p.waitForTimeout(500); await is('the back button', 'Saved', 3)
      await tab(p, 'Home'); await p.waitForTimeout(300); await is('a tap still works', 'Home', 0)
      const row = await p.locator('#home .picks').boundingBox()
      await drag(far, row.y + 20, go, 0); await is('the filters scroll by themselves', 'Home', 0)
      await drag(far, row.y + 20, go, 0); await is('also at their end', 'Home', 0)
      await drag(width * .6, mid, -width * .12, 0); await is('a small move goes back', 'Home', 0)
      await tab(p, 'Browse'); await p.waitForTimeout(300)
      check(`${n} browse keeps its place`, (await text(p, '.count')).startsWith('2/') && title.length > 0, await text(p, '.count'))
      await p.setViewportSize({ width: height, height: width }); await p.waitForTimeout(400); await is('turning the phone', 'Browse', 1)
    })),
    ...[[375, 829], [390, 844], [412, 915], [1536, 742], [1440, 900], [1280, 620], [900, 700]].map(([width, height]) => visit(`gaps ${width}`, { viewport: { width, height }, serviceWorkers: 'block' }, async (p) => {
      await start(p); await tab(p, 'Browse'); await p.waitForTimeout(300)
      const gaps = await p.evaluate(async () => {
        for (let n = 0; n < 45; n++) { [...document.querySelectorAll('.story')].at(-2)?.scrollIntoView(); await new Promise((r) => setTimeout(r, 50)) }
        return [...document.querySelectorAll('.story:not(.end)')].map((s) => {
          const box = s.querySelector('.extra'), b = box.getBoundingClientRect(), fit = [...box.children].map((c) => c.getBoundingClientRect()).filter((r) => r.left < b.right - 5)
          return { gap: Math.round((b.height - fit.reduce((t, r) => t + r.height, 0)) / (fit.length + 2)), cut: fit.some((r) => r.height && r.bottom > b.bottom + 1) || s.scrollHeight > s.clientHeight + 1 || s.offsetHeight > s.parentElement.clientHeight + 1, shown: fit.length, title: s.querySelector('h2').textContent }
        })
      })
      const sorted = gaps.map((g) => g.gap).sort((a, b) => a - b)
      console.log(`gaps ${width}: ${gaps.length} cards, middle ${sorted[sorted.length >> 1]}px, 9 in 10 under ${sorted[Math.floor(sorted.length * .9)]}px, largest ${sorted.at(-1)}px`)
      if (width < 860) check(`gaps ${width} no large empty space`, sorted[Math.floor(sorted.length * .9)] <= 30, JSON.stringify(gaps.filter((g) => g.gap > 30).slice(0, 4)))
      check(`gaps ${width} nothing is cut in half`, !gaps.some((g) => g.cut), gaps.find((g) => g.cut)?.title)
    })),
    visit('pictures', { viewport: { width: 320, height: 568 }, serviceWorkers: 'block' }, async (p) => {
      await start(p); await tab(p, 'Browse'); await p.waitForTimeout(900)
      const big = p.locator('.story .cover.shown').first()
      check('a picture names its source', await big.locator('.from').innerText().then((t) => /[a-z]\.[a-z]/.test(t), () => false))
      const clash = await p.evaluate(async () => {
        for (let n = 0; n < 60; n++) { [...document.querySelectorAll('.story')].at(-2)?.scrollIntoView(); await new Promise((r) => setTimeout(r, 50)) }
        for (const s of document.querySelectorAll('.story')) { s.scrollIntoView(); await new Promise((r) => setTimeout(r, 15)) }
        return [...document.querySelectorAll('.story .cover.shown')].filter((c) => { const k = c.querySelector('.kind').getBoundingClientRect(), f = c.querySelector('.from').getBoundingClientRect(); return k.right > f.left || f.right > innerWidth || f.width < 50 }).map((c) => c.innerText)
      })
      check('labels on a picture never overlap', clash.length === 0 && await p.locator('.story .cover.shown').count() > 40, `${clash.join(' | ')} of ${await p.locator('.story .cover.shown').count()}`)
    }),
    visit('all seen', { viewport: { width: 360, height: 640 }, serviceWorkers: 'block' }, async (p) => {
      await start(p)
      const total = parseInt(await text(p, '#home .dim'))
      const ids = (await import('node:fs')).readdirSync('dist/s').map((f) => f.replace('.html', ''))
      await p.evaluate((x) => localStorage.setItem('seen-stories', JSON.stringify(x)), ids)
      await p.reload(); await p.waitForSelector(list); await tab(p, 'Browse')
      await p.getByText('all caught up').waitFor()
      check('says when every story was seen', await text(p, '.count') === 'done' && await p.locator('.story').count() === 1, await text(p, '.count'))
      await p.screenshot({ path: 'test-results/all-seen.png' })
      await p.getByRole('button', { name: 'Browse them again' }).click(); await p.waitForTimeout(400)
      check('can browse everything again', await text(p, '.count') === `1/${total}`, await text(p, '.count'))
    }),
    visit('no-live', { viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }, async (p) => {
      await p.route('**/live.json', (r) => r.abort())
      await start(p)
      check('works without the live part', await p.locator(list).count() === 5)
    }),
    visit('shared', { viewport: { width: 390, height: 844 } }, async (p) => {
      await p.goto(`${url}s/openssh-10-7.html`)
      await p.waitForSelector('.page.open')
      check('a shared link opens its story', (await text(p, 'article h1')).includes('OpenSSH') && p.url() === `${url}#openssh-10-7`, p.url())
      const raw = await (await fetch(`${url}s/openssh-10-7.html`)).text()
      check('a shared link carries its headline', raw.includes('og:title" content="OpenSSH 10.7'))
      await p.goto(`${url}#nothing-here`)
      await p.getByText('no longer available').waitFor({ timeout: 5000 })
    }),
    visit('every page', { viewport: { width: 360, height: 640 }, serviceWorkers: 'block' }, async (p) => {
      await start(p)
      const ids = (await import('node:fs')).readdirSync('dist/s').map((f) => f.replace('.html', ''))
      const wide = await p.evaluate(async (list) => {
        const bad = [], page = document.querySelector('.page')
        for (const id of list) {
          location.hash = encodeURIComponent(id)
          const wrong = () => !page.classList.contains('open') || page.scrollWidth > page.clientWidth || page.querySelectorAll('article a').length === 0
          await new Promise((r) => setTimeout(r, 25))
          for (let n = 0; n < 20 && wrong(); n++) await new Promise((r) => setTimeout(r, 200)) // the first older story downloads a file
          if (wrong()) bad.push(id)
        }
        return bad
      }, ids)
      check('every shared story opens, fits and has a source', wide.length === 0, wide.join(' '))
    }),
    visit('monitor', { viewport: { width: 360, height: 640 } }, async (p, c) => {
      await start(p); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(600)
      await p.route('https://api.github.com/**', (r) => r.fulfill({ json: { workflow_runs: [{ id: 8, run_number: 13, event: 'schedule', status: 'completed', conclusion: 'success', created_at: new Date(Date.now() + 60000).toISOString(), html_url: 'https://github.com/x/8' }, { id: 7, run_number: 12, event: 'workflow_dispatch', status: 'completed', conclusion: 'success', created_at: new Date().toISOString(), html_url: 'https://github.com/x/7' }] } }))
      const visits = { at: new Date().toISOString(), days: [3, 0, 4, 9, 6, 14, 23].map((count, n) => ({ day: `2027-01-${String(4 + n).padStart(2, '0')}`, count })), hours: Array.from({ length: 24 }, (_, h) => (h > 6 ? (h * 7) % 11 : 0)),
        people: { days: [2, 0, 3, 5, 4, 8, 11].map((count, n) => ({ day: `2027-01-${String(4 + n).padStart(2, '0')}`, count, fresh: count >> 1 })), week: 15, ever: 21 },
        pages: [{ path: '/home', title: 'home', count: 20 }, { path: '/browse', title: 'browse', count: 9 }, { path: '/story/openssh-10-7', title: 'OpenSSH 10.7 fixes a flaw, with quite a long headline to wrap', count: 6 }, { path: '/story/abc', title: 'How language models work, a visual guide', count: 3 }, { path: 'save', title: '', event: true, count: 2 }, { path: 'browsed-10-stories', title: '', event: true, count: 1 }],
        systems: [{ name: 'Android', count: 22 }, { name: 'iOS', count: 15 }, { name: 'Windows', count: 3 }], browsers: [{ name: 'Chrome', count: 25 }, { name: 'Safari', count: 15 }], places: [{ name: 'India', count: 40 }], from: [{ name: '(unknown)', count: 40 }] }
      const secret = randomUUID(), at = new Date().toISOString()
      const box = await seal(JSON.stringify({ refreshes: [{ at, by: 'workflow_dispatch', stories: 190, sources: 34, failed: ['Python: HTTP 500'], written: 1, skipped: 1, tokens: 312000, run: { id: 7, number: 12 }, fresh: [{ id: 'openssh-10-7', title: 'A new story with quite a long headline to wrap' }], wrote: [{ id: 'openssh-10-7', title: 'A written story' }], left: [{ title: 'An opinion', why: 'Opinion' }] }], traffic: visits }), secret)
      await p.route('**/content/status.json', (r) => r.fulfill({ json: box }))
      await p.goto(`${url}monitor.html`)
      await p.getByLabel('Password').fill('wrong')
      await p.getByRole('button', { name: 'Open' }).click()
      await p.getByText('not right').waitFor()
      check('monitoring shows nothing without the password', !(await p.locator('body').innerText()).includes('breakdowns'))
      await p.screenshot({ path: 'test-results/monitor-lock.png' })
      await p.getByLabel('Password').fill(secret)
      await p.getByRole('button', { name: 'Open' }).click()
      await p.getByRole('heading', { name: 'Latest refreshes' }).waitFor()
      check('monitoring shows checks that were not due', await p.getByText('Checked, not due yet').count() === 1 && await p.locator('.runs details').count() === 2)
      await p.getByText('1 new story, 1 breakdown').click()
      check('a run lists its stories', await p.getByRole('link', { name: 'A written story' }).isVisible() && await p.getByRole('link', { name: 'Open run 12 on GitHub' }).getAttribute('href') === 'https://github.com/x/7')
      check('monitoring shows visits', await p.locator('.tile', { hasText: 'People today' }).innerText().then((t) => t.includes('5 new, 6 came back')) && await p.getByRole('link', { name: 'OpenSSH 10.7 fixes' }).count() === 1)
      await p.getByRole('button', { name: /^Thu 7 Jan/ }).click()
      check('a column shows its number', (await p.locator('.readout').first().innerText()).startsWith('5 people'), await p.locator('.readout').first().innerText())
      check('monitoring fits the screen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth))
      await p.screenshot({ path: 'test-results/monitor.png', fullPage: true })
      await p.setViewportSize({ width: 1280, height: 900 }); await p.screenshot({ path: 'test-results/monitor-wide.png', fullPage: true })
      // the first evening: visits, but nobody counted as a person yet
      const early = [0, 0, 0, 0, 0, 43, 0].map((count, n) => ({ day: `2026-12-${25 + n}`, count }))
      const first = await seal(JSON.stringify({ refreshes: [], traffic: { ...visits, days: early, people: { days: early.map((d) => ({ day: d.day, count: 0, fresh: 0 })), week: 0, ever: 0 } } }), secret)
      await p.route('**/content/status.json', (r) => r.fulfill({ json: first })); await p.reload(); await p.locator('.tile').first().waitFor()
      await p.getByRole('button', { name: 'Wed 30 Dec: not counted yet' }).click()
      check('days before counting began are not shown as zero', await p.getByText('Counting people began on 31 December').count() === 1 && (await p.locator('.readout').first().innerText()).includes('not counted yet'))
      await p.screenshot({ path: 'test-results/monitor-first.png' })
      await c.setOffline(true); await p.goto(url)
      check('monitoring does not replace the offline app', await p.locator(list).first().isVisible().catch(() => false) || await p.waitForSelector(list, { timeout: 4000 }).then(() => true, () => false))
    }),
    visit('calm', { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }, async (p) => {
      await start(p)
      await tab(p, 'Browse')
      check('reduced motion hides nothing', await p.locator('.wait').count() === 0)
    }),
  ])
} finally { await browser.close(); await server.close() }
if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
console.log('Phone checks passed: 3 screen sizes, offline, failed load, no live feed, direct and shared links, seen stories, every story page, swiping between tabs, missing pictures, reduced motion.')
