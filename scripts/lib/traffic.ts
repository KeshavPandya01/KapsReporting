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
  const hits = await get(`hits?limit=100&${range}`) as { hits: { path: string; title: string; event: boolean; count: number }[] }
  const named = async (page: string): Promise<Named[]> => ((await get(`${page}?limit=6&${range}`)).stats ?? []).map((s: Named) => ({ name: String(s.name || 'Unknown').slice(0, 80), count: s.count }))
  const hours = Array.from({ length: 24 }, () => 0)
  for (const d of total.stats ?? []) d.hourly?.forEach((n, h) => { if (h < 24) hours[h]! += n })
  return {
    at: new Date(now).toISOString(), days: (total.stats ?? []).map((d) => ({ day: d.day, count: d.daily ?? 0 })), hours,
    pages: (hits.hits ?? []).map((h) => ({ path: h.path.slice(0, 120), title: (h.title ?? '').slice(0, 160), event: !!h.event, count: h.count })),
    systems: await named('systems'), browsers: await named('browsers'), places: await named('locations'), from: await named('toprefs'),
  }
}
