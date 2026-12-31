import type { LiveItem } from './content/live.ts'
import { key } from './key.ts'
import type { Post } from './post.ts'
import { alike } from './related.ts'
import { topicOf } from './art.ts'

const HOUR = 3_600_000
const KIND: Record<string, number> = {
  Breach: 45, Vulnerability: 40, Malware: 38, Privacy: 35, 'AI launch': 34, 'Language update': 30, Policy: 28, Release: 28, News: 18, Outage: 15, 'Tool update': 14, Research: 12, 'Developer talk': 4,
}
/** Names most developers use or depend on. npm and pypi are left out: on a story they only say where a package lives. */
const WIDE = new Set(['nodejs', 'python', 'linux', 'windows', 'github', 'gitlab', 'git', 'google', 'googlecloud', 'azure', 'cloudflare', 'vercel', 'chrome', 'firefox', 'apple', 'android', 'docker', 'kubernetes', 'react', 'nextjs', 'typescript', 'javascript', 'java', 'go', 'rust', 'postgresql', 'mysql', 'redis', 'mongodb', 'vscode', 'claude', 'anthropic', 'gemini', 'okta'])
const SECURITY = new Set(['flaw', 'malware', 'breach'])

/** How much a story matters to a developer today. Every part is a fact we already have; nothing here is a guess by AI. */
export function weight(p: Post, reports: LiveItem[], now = Date.now()): number {
  const points = Math.max(0, ...reports.map((r) => Number(r.text?.match(/^(\d+) points on Hacker News/)?.[1] ?? 0)))
  const score = Math.max(0, ...reports.map((r) => r.detail?.score ?? 0))
  const outlets = new Set(p.sources.map((s) => { try { return new URL(s.url).hostname } catch { return s.url } })).size
  return (p.ongoing ? 70 : KIND[p.kind] ?? 10)
    + (p.ongoing ? 0 : p.urgency === 'act-now' ? 22 : p.urgency === 'plan' ? 8 : 0)
    + (p.icons.some((i) => WIDE.has(i)) ? 14 : 0)
    + (score >= 9 ? 8 : 0)
    + Math.min(24, points / 20)
    + Math.min(10, (outlets - 1) * 5)
    - Math.min(8, Math.max(0, now - Date.parse(p.at)) / HOUR / 3)
}

/** The day's most important stories, most important first. At most 3 are about security and 2 share a topic, so one busy subject can't fill it. */
export function brief(posts: Post[], items: LiveItem[] = [], now = Date.now(), size = 5): Post[] {
  const by = new Map(items.map((i) => [key(i.id), i]))
  const ranked = posts.map((p) => ({ p, topic: topicOf(p), w: weight(p, [p.id, ...p.also].flatMap((id) => by.get(id) ?? []), now) })).sort((a, b) => b.w - a.w)
  const out: typeof ranked = []
  const take = (hours: number, mixed: boolean) => {
    for (const x of ranked) {
      if (out.length === size) return
      if (now - Date.parse(x.p.at) > hours * HOUR || out.some((o) => o.p === x.p || alike(o.p.headline, x.p.headline))) continue
      if (mixed && (out.filter((o) => o.topic === x.topic).length === 2 || (SECURITY.has(x.topic) && out.filter((o) => SECURITY.has(o.topic)).length === 3))) continue
      out.push(x)
    }
  }
  // A quiet day is filled from the days before it, and only then with more of the same subject.
  take(24, true); take(72, true); take(72, false)
  return out.sort((a, b) => b.w - a.w).map((o) => o.p)
}

const COUNT = ['First', 'Second', 'Third', 'Fourth', 'Fifth']
/** What the voice says for one story. Codes such as CVE numbers are shown, not spoken. */
export function spoken(p: Post, n: number): string {
  const line = p.headline.replace(/\s*\((?:CVE|GHSA)-[^)]*\)/g, '').replace(/\b(?:CVE|GHSA)-[\w-]+/g, '').replace(/\s+/g, ' ').trim().replace(/[.;,:]$/, '')
  return `${COUNT[n] ?? 'Next'}: ${line}.${p.ongoing ? ' This is still going on.' : p.urgency === 'act-now' ? ' Act on this one now.' : ''}`
}
