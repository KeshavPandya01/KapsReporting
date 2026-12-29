// Uses the built app the way a phone would. Run `npm run build` first.
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const server = await preview({ preview: { port: 4179, strictPort: true }, logLevel: 'error' })
const url = 'http://localhost:4179/'
const browser = await chromium.launch({ channel: 'msedge' })
mkdirSync('test-results', { recursive: true })
const problems = []
const check = (name, ok, got = '') => { if (!ok) problems.push(`${name} ${got}`) }
const text = (p, s) => p.locator(s).innerText()

async function visit(name, options, steps) {
  const context = await browser.newContext(options)
  const page = await context.newPage()
  page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`))
  try { await steps(page, context) } catch (e) { problems.push(`${name}: ${e.message.split('\n')[0]}`) }
  await context.close()
}
const start = async (p) => { await p.goto(url); await p.waitForSelector('.story'); await p.evaluate(() => document.fonts.ready) }

const walk = (name, width, height) => visit(name, { viewport: { width, height }, hasTouch: true }, async (p) => {
  await start(p)
  const total = await p.locator('.headlines ol').first().locator('li').count()
  check(`${name} opens on the headlines`, total === 5 && (await text(p, '.count')) === `Top ${total}`)
  check(`${name} headlines are not too wide`, await p.evaluate(() => { const x = document.querySelector('.feed'); return x.scrollWidth <= x.clientWidth }))
  await p.screenshot({ path: `test-results/${name}-headlines.png` })
  check(`${name} lists the latest`, await p.locator('.rows li').count() === 10)
  await p.getByRole('button', { name: /^Show \d+ more/ }).click()
  check(`${name} shows more`, await p.locator('.rows li').count() === 20)
  await p.getByRole('button', { name: 'Security', exact: true }).click()
  await p.locator('.picks').scrollIntoViewIfNeeded()
  await p.evaluate(() => document.querySelector('.picks').scrollIntoView({ block: 'start' }))
  await p.waitForTimeout(200)
  await p.screenshot({ path: `test-results/${name}-latest.png` })
  await p.locator('.rows button').first().click()
  await p.waitForTimeout(450)
  check(`${name} live breakdown opens`, await p.locator('.page.open article h1').count() === 1)
  await p.screenshot({ path: `test-results/${name}-live-page.png`, fullPage: false })
  await p.goBack()
  await p.waitForTimeout(450)
  check(`${name} live breakdown closes`, await p.locator('.page.open').count() === 0)
  await p.evaluate(() => document.querySelector('.feed').scrollTo(0, 0))
  await p.waitForTimeout(200)
  await p.locator('.headlines ol').first().locator('button').nth(3).click()
  await p.waitForTimeout(250)
  check(`${name} headline jumps to its story`, (await text(p, '.count')) === `4/${total}`, await text(p, '.count'))
  await p.getByRole('button', { name: 'Headlines', exact: true }).click()
  await p.waitForTimeout(900)
  check(`${name} goes back to the headlines`, (await text(p, '.count')) === `Top ${total}`, await text(p, '.count'))
  await p.locator('.feed').focus()
  await p.keyboard.press('ArrowDown')
  await p.waitForTimeout(700)
  for (let i = 0; i < total; i++) {
    check(`${name} counter ${i}`, (await text(p, '.count')) === `${i + 1}/${total}`, await text(p, '.count'))
    const fit = await p.evaluate((n) => { const s = document.querySelectorAll('.story')[n]; return [s.offsetHeight - s.parentElement.clientHeight, s.scrollWidth - s.clientWidth] }, i)
    check(`${name} story ${i} fits the screen`, fit[0] <= 0 && fit[1] <= 0, String(fit))
    await p.waitForTimeout(1750)
    await p.screenshot({ path: `test-results/${name}-${i}.png` })
    await p.locator('.story .more').nth(i).click()
    await p.waitForTimeout(450)
    check(`${name} breakdown ${i} opens`, await p.locator('.page.open').count() === 1)
    check(`${name} breakdown ${i} is not too wide`, await p.evaluate(() => { const x = document.querySelector('.page'); return x.scrollWidth <= x.clientWidth }))
    if (i === 1) await p.locator('table').scrollIntoViewIfNeeded()
    if (i < 2) await p.screenshot({ path: `test-results/${name}-page-${i}.png` })
    if (i % 2) await p.goBack(); else await p.getByRole('button', { name: 'Back', exact: true }).click()
    await p.waitForTimeout(450)
    check(`${name} breakdown ${i} closes`, await p.evaluate(() => getComputedStyle(document.querySelector('.page')).visibility === 'hidden' && document.activeElement?.className === 'more'))
    await p.keyboard.press('ArrowDown')
    await p.waitForTimeout(700)
  }
  check(`${name} reaches the live cards`, (await text(p, '.count')) === 'latest', await text(p, '.count'))
  await p.screenshot({ path: `test-results/${name}-live.png` })
  const have = await p.locator('.live').count()
  for (let i = 0; i < have + 2; i++) { await p.evaluate((n) => document.querySelectorAll('.live')[n].scrollIntoView(), i); await p.waitForTimeout(120) }
  check(`${name} keeps loading more`, await p.locator(".live").count() >= have + 8, String(await p.locator('.live').count()))
  const tall = await p.evaluate(() => [...document.querySelectorAll('.live')].filter((s) => s.offsetHeight > s.parentElement.clientHeight + 1 || s.scrollWidth > s.clientWidth).map((s) => s.querySelector('h2').textContent))
  check(`${name} live cards fit the screen`, tall.length === 0, tall.join(' | '))
  check(`${name} logos load`, await p.evaluate(() => [...document.images].every((x) => x.naturalWidth > 0)))
})

try {
  await Promise.all([
    walk('phone', 390, 844), walk('small', 360, 640), walk('desktop', 1440, 900),
    visit('offline', { viewport: { width: 390, height: 844 } }, async (p, c) => {
      await start(p)
      await p.evaluate(() => navigator.serviceWorker.ready)
      await p.waitForFunction(async () => (await (await caches.open('dev-news-v2')).keys()).some((r) => r.url.includes('/content/2')), null, { timeout: 8000 })
      await p.waitForTimeout(600)
      await c.setOffline(true)
      await p.reload()
      await p.waitForSelector('.story', { timeout: 5000 })
      check('offline logos', await p.evaluate(() => [...document.images].every((x) => x.complete && x.naturalWidth > 0)))
    }),
    visit('failure', { viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }, async (p) => {
      await p.route('**/content/**', (r) => r.abort())
      await p.goto(url)
      await p.getByText('didn’t load').waitFor({ timeout: 5000 })
      await p.unroute('**/content/**')
      await p.getByRole('button', { name: 'Try again' }).click()
      await p.waitForSelector('.story', { timeout: 5000 })
    }),
    visit('link', { viewport: { width: 390, height: 844 } }, async (p) => {
      await p.goto(`${url}#openssh-10-7`)
      await p.waitForSelector('.page.open')
      check('direct link', (await text(p, 'article h1')).includes('OpenSSH'))
      await p.getByRole('button', { name: 'Back', exact: true }).click()
      await p.waitForTimeout(450)
      check('direct link closes', await p.locator('.page.open').count() === 0)
    }),
    visit('no-live', { viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }, async (p) => {
      await p.route('**/live.json', (r) => r.abort())
      await start(p)
      check('works without the live part', await p.locator('.headlines li').count() === 5 && await p.locator('.live').count() === 0)
    }),
    visit('every page', { viewport: { width: 360, height: 640 }, serviceWorkers: 'block' }, async (p) => {
      await start(p)
      const ids = await p.evaluate(async () => (await (await fetch('content/live.json')).json()).items.map((i) => i.id))
      const wide = await p.evaluate(async (list) => {
        const bad = [], page = document.querySelector('.page')
        for (const id of list) {
          location.hash = encodeURIComponent(id)
          await new Promise((r) => setTimeout(r, 25))
          if (!page.classList.contains('open')) continue // already covered by a written story
          if (page.scrollWidth > page.clientWidth || page.querySelectorAll('article a').length === 0) bad.push(id)
        }
        return bad
      }, ids)
      check('every live breakdown fits and has a source', wide.length === 0, wide.join(' '))
    }),
    visit('calm', { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }, async (p) => {
      await start(p)
      check('reduced motion hides nothing', await p.locator('.wait').count() === 0)
    }),
  ])
} finally { await browser.close(); await server.close() }
if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
console.log('Phone checks passed: 3 screen sizes, offline, failed load, no live feed, direct link, reduced motion.')
