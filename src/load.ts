import type { Edition, Written } from './content/schema.ts'
import type { Live, LiveItem } from './content/live.ts'
import { toPosts, type Post } from './post.ts'

type Raw = { editions: Edition[]; live?: Live; written?: Written[] }
declare global { interface Window { __NEWS__?: Raw } }

/** items: the reports the stories were made from. The widget ranks stories with them. */
export type News = { posts: Post[]; items: LiveItem[]; updated?: string }
const WEEK = 7 * 86_400_000

async function get(file: string, base: string) {
  const r = await fetch(`${base}content/${file}`)
  if (!r.ok) throw new Error(`${file}: ${r.status}`)
  return r.json()
}
const editions = (days: string[], base: string) => Promise.all(days.map((d) => get(`${d}.json`, base) as Promise<Edition>))
const breakdowns = (base: string): Promise<Written[]> => get('written.json', base).then((w) => w.items, () => [])

export async function load(base: string = import.meta.env.BASE_URL): Promise<News> {
  const raw = window.__NEWS__
  if (raw) return { posts: toPosts(raw.editions, raw.live?.items ?? [], raw.written), items: raw.live?.items ?? [], updated: raw.live?.updated }
  const { days } = await get('index.json', base) as { days: string[] }
  // The written stories still work if the automatic part can't be read.
  const [byHand, live, written] = await Promise.all([editions(days.filter((d, n) => n === 0 || Date.now() - Date.parse(d) < WEEK), base), get('live.json', base).catch(() => undefined) as Promise<Live | undefined>, breakdowns(base)])
  return { posts: toPosts(byHand, live?.items ?? [], written), items: live?.items ?? [], updated: live?.updated }
}

/** Shared links outlive the feed, so older stories are kept in files of their own. */
export async function loadOlder(base: string = import.meta.env.BASE_URL): Promise<Post[]> {
  if (window.__NEWS__) return []
  const { days } = await get('index.json', base) as { days: string[] }
  const [byHand, older, written] = await Promise.all([editions(days, base), get('older.json', base).catch(() => undefined) as Promise<Live | undefined>, breakdowns(base)])
  return toPosts(byHand, older?.items ?? [], written)
}
