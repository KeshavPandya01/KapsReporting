import type { Traffic, Named } from '../../src/monitor/health.ts'
import { COUNTER_NAME } from '../../src/counter.ts'

type Day = { day: string; hourly?: number[]; daily: number }
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const hour = (t: number) => new Date(Math.floor(t / 3_600_000) * 3_600_000).toISOString().replace('.000', '')

/** The last 7 days of visits. The key only reads numbers, and is never printed. */
export async function traffic(key: string, now = Date.now(), pause = 400): Promise<Traffic> {
  const range = `start=${hour(now - 6 * 86_400_000)}&end=${hour(now + 3_600_000)}`
  const get = async (what: string) => {
    await wait(pause) // GoatCounter allows 4 questions a second
    const r = await fetch(`https://${COUNTER_NAME}.goatcounter.com/api/v0/stats/${what}`, { headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(15_000) })
    // GoatCounter's own words say what was wrong with the question. They never include the key.
    const said = r.ok ? '' : (await r.text().catch(() => '')).replaceAll(key, '').replace(/[{}"\s]+/g, ' ').trim().slice(0, 90)
    if (!r.ok) throw new Error(r.status === 401 ? 'GoatCounter did not accept the key' : r.status === 403 ? 'the key may not read statistics' : `GoatCounter answered ${r.status} for ${what.split('?')[0]}${said && `, ${said}`}`)
    return r.json()
  }
  const total = await get(`total?${range}`) as { total: number; stats: Day[] }
  const hits = await get(`hits?limit=100&${range}`) as { hits: { path: string; title: string; event: boolean; count: number; stats?: Day[] }[] }
  // Everyone since counting began. Until someone has been counted, this may be refused; the last 7 days are the next best.
  const ever = await get(`hits?limit=100&path_by_name=true&include_paths=reader-new&start=2026-12-30T00:00:00Z&end=${hour(now + 3_600_000)}`).catch(() => hits) as typeof hits
  // Home opens are the closest to people. Other screens would count one person several times.
  const named = async (page: string): Promise<Named[]> => ((await get(`${page}?limit=6&path_by_name=true&include_paths=${encodeURIComponent('/home')}&${range}`).catch(() => get(`${page}?limit=6&${range}`))).stats ?? []).map((s: Named) => ({ name: String(s.name || 'Unknown').slice(0, 80), count: s.count }))
  // The range can touch an eighth day, depending on the time zone. Everything below uses the same last 7.
  total.stats = (total.stats ?? []).slice(-7)
  const kept = new Set(total.stats.map((d) => d.day))
  for (const h of hits.hits ?? []) if (h.stats?.length) { h.stats = h.stats.filter((d) => kept.has(d.day)); h.count = h.stats.reduce((n, d) => n + (d.daily ?? 0), 0) }
  const hours = Array.from({ length: 24 }, () => 0)
  const add = (days: Day[] | undefined, sign: number) => { for (const d of days ?? []) d.hourly?.forEach((n, h) => { if (h < 24) hours[h]! += sign * n }) }
  // The "+1"s for people are not visits, so they come off the totals again.
  const isReader = (p: { path: string }) => /^\/?reader-(new|week|day)$/.test(p.path)
  const readers = (hits.hits ?? []).filter(isReader)
  add(total.stats, 1); for (const p of readers) add(p.stats, -1)
  const on = (name: string, day: string) => readers.filter((p) => p.path.endsWith(name)).flatMap((p) => p.stats ?? []).filter((d) => d.day === day).reduce((n, d) => n + (d.daily ?? 0), 0)
  const days = (total.stats ?? []).map((d) => d.day), last = days.at(-1) ?? new Date(now).toISOString().slice(0, 10)
  const monday = new Date(Date.parse(last) - ((new Date(last).getUTCDay() + 6) % 7) * 86_400_000).toISOString().slice(0, 10)
  const sum = (l: number[]) => l.reduce((a, b) => a + b, 0)
  return {
    at: new Date(now).toISOString(), days: (total.stats ?? []).map((d) => ({ day: d.day, count: Math.max(0, (d.daily ?? 0) - sum(['new', 'week', 'day'].map((n) => on(`reader-${n}`, d.day)))) })), hours: hours.map((n) => Math.max(0, n)),
    people: { days: days.map((day) => ({ day, count: on('reader-day', day), fresh: on('reader-new', day) })), week: sum(days.filter((d) => d >= monday).map((d) => on('reader-week', d))), ever: sum((ever.hits ?? []).filter((p) => p.path.endsWith('reader-new')).map((p) => p.count)) },
    pages: (hits.hits ?? []).filter((p) => !isReader(p) && p.count > 0).sort((a, b) => b.count - a.count).map((h) => ({ path: h.path.slice(0, 120), title: (h.title ?? '').slice(0, 160), event: !!h.event, count: h.count })),
    systems: await named('systems'), browsers: await named('browsers'), places: await named('locations'), from: await named('toprefs'),
  }
}
