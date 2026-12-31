// Builds the automatic part of the feed: public/content/live.json, the last 7 days, newest first.
// Older items move to older.json for 60 days, so shared links keep working.
// Set PREVIOUS_LIVE to the address of the live site's own live.json, so items survive after a source drops them.
import { writeFileSync } from 'node:fs'
import { live, liveItem, type LiveItem } from '../src/content/live.ts'
import { parseFeed, type Item } from './lib/feeds.ts'
import { fromAdvisories, fromFeed, fromKev, fromMalware, merge } from './lib/live.ts'
import { dropRepeats, preview } from './lib/explain.ts'
import { begin } from './lib/history.ts'
import { traffic } from './lib/traffic.ts'
import { fromLive } from '../src/post.ts'
import { advisories, each, KEV, read, reason, sourcesSince, wanted } from './lib/sources.ts'

const DAYS = 7
const KEEP = 60
const now = new Date()
const since = new Date(now.getTime() - DAYS * 86_400_000)
const failed: string[] = []
const attempt = async (name: string, work: () => Promise<void>) => { try { await work() } catch (e) { failed.push(`${name}: ${reason(e)}`) } }

const feeds: LiveItem[] = [], official: LiveItem[] = [], flaws: any[] = [], malware: any[] = [], before: LiveItem[] = []
const plainFeeds = sourcesSince(since).filter((s) => !/advisories|malware|CISA/.test(s.name))
const jobs: [string, () => Promise<void>][] = [
  ...plainFeeds.map(({ name, url, official: o, product, only, not, parse = (b) => parseFeed(b, / status$/.test(name)) }): [string, () => Promise<void>] => [name, async () => {
    const items: Item[] = parse(await read(url.replace('hitsPerPage=60', 'hitsPerPage=300'))).filter((i) => i.url.startsWith('http') && wanted({ name, url, official: o, only, not }, i.title)).map((i) => ({ source: name, official: o, ...i }))
    feeds.push(...items.flatMap((i) => fromFeed(i, product) ?? []))
  }]),
  ['CISA exploited list', async () => { official.push(...fromKev(await read(KEV))) }],
  ...(['critical', 'high'] as const).map((s): [string, () => Promise<void>] => [`GitHub advisories, ${s}`, async () => { flaws.push(...JSON.parse(await read(advisories(`type=reviewed&severity=${s}&per_page=100`, since)))) }]),
  ['GitHub malware', async () => { malware.push(...JSON.parse(await read(advisories('type=malware&per_page=100', since)))) }],
]
await each(jobs, ([name, work]) => attempt(name, work))
if (failed.length > jobs.length / 2) { console.error(`Too many sources failed, keeping the old feed:\n  ${failed.join('\n  ')}`); process.exit(1) }

const previous = process.env.PREVIOUS_LIVE
let last = ''
if (previous) await attempt('previous feed', async () => { const p = live.parse(JSON.parse(await read(previous))); before.push(...p.items); last = p.updated })
if (previous) await attempt('previous older stories', async () => { before.push(...live.parse(JSON.parse(await read(previous.replace('live.json', 'older.json')))).items) })

const downloads = new Map<string, number>()
const names = [...new Set(flaws.flatMap((a) => a.vulnerabilities.filter((v: any) => v.package.ecosystem === 'npm').map((v: any) => v.package.name as string)))]
await each(names, async (n) => { try { downloads.set(n, JSON.parse(await read(`https://api.npmjs.org/downloads/point/last-week/${n}`)).downloads) } catch { /* unknown packages count as small */ } })

const all = [official, fromAdvisories(flaws, (n) => downloads.get(n) ?? 0), fromMalware(malware), feeds, before]
const everything = merge(all, now, KEEP)
const edge = new Date(now.getTime() - DAYS * 86_400_000).toISOString()
const merged = everything.filter((i) => i.at >= edge)

// Pages describe themselves for link previews, in words and with a picture. Ask each page once, and remember the answer.
// Records such as advisories and status pages only offer their site's logo, so they aren't asked.
const known = new Map(before.map((i) => [i.id, i] as const))
const ask = merged.filter((i) => {
  const b = known.get(i.id)
  if (b?.about !== undefined) i.about = b.about
  // Until this date a busy site was remembered as having no picture, so those answers are asked for once more.
  if (b?.image || (b?.image === '' && last > '2026-12-31T07:30')) i.image = b.image
  return (i.kind === 'Discussion' || i.kind === 'News' || i.kind === 'Announcement') && i.url.startsWith('https://') && (i.image === undefined || (i.about === undefined && i.kind !== 'Announcement'))
})
// One page at a time per site: asking for many at once gets us refused.
const sites = new Map<string, LiveItem[]>()
for (const i of ask.slice(0, 200)) { const h = new URL(i.url).host; sites.set(h, [...sites.get(h) ?? [], i]) }
await each([...sites.values()], async (list) => {
  for (const i of list) { const p = await preview(i.url); if (!p) continue; i.image = p.image; if (i.kind !== 'Announcement') i.about ??= p.about }
}, 12)
console.log(`Pictures: asked ${Math.min(ask.length, 200)} pages, ${merged.filter((i) => i.image).length} reports have one`)
dropRepeats(merged)

const items = merged.flatMap((i) => { const r = liveItem.safeParse(i); if (!r.success) console.error(`Skipped ${i.id}`); return r.success ? [r.data] : [] })
const older = before.length ? everything.filter((i) => i.at < edge && before.some((b) => b.id === i.id)) : []
if (!items.length) { console.error('Nothing found, keeping the old feed'); process.exit(1) }
writeFileSync(new URL('../public/content/live.json', import.meta.url), JSON.stringify({ updated: now.toISOString(), items }) + '\n')
writeFileSync(new URL('../public/content/older.json', import.meta.url), JSON.stringify({ updated: now.toISOString(), items: older }) + '\n')
const old = new Set(before.map((b) => b.id))
const fresh = previous ? items.filter((i) => !old.has(i.id)).flatMap((i) => { const p = fromLive(i); return p ? [{ id: p.id, title: p.headline.slice(0, 120) }] : [] }).slice(0, 80) : undefined
const { GITHUB_RUN_ID: runId, GITHUB_RUN_NUMBER: runNumber } = process.env
const { GOATCOUNTER_KEY } = process.env
const visits = !process.env.GITHUB_ACTIONS ? undefined : GOATCOUNTER_KEY ? await traffic(GOATCOUNTER_KEY.trim()).catch((e) => ({ problem: reason(e).slice(0, 200) })) : { problem: 'GitHub has no secret named GOATCOUNTER_KEY' }
const missed = failed.filter((f) => !f.startsWith('previous'))
await begin({ at: now.toISOString(), by: process.env.STARTED_BY ?? process.env.GITHUB_EVENT_NAME ?? 'a computer', stories: items.length, sources: jobs.length, failed: missed.map((f) => f.slice(0, 160)), ...(fresh && { fresh }), ...(runId && { run: { id: Number(runId), number: Number(runNumber) } }) },
  previous ? await read(previous.replace('live.json', 'status.json')).catch(() => '') : undefined, visits)
console.log(`${items.length} live cards from ${jobs.length - missed.length} of ${jobs.length} sources`)
if (failed.length) console.error(`Could not read:\n  ${failed.join('\n  ')}`)
