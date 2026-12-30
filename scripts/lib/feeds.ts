import { XMLParser } from 'fast-xml-parser'

export type Item = { source: string; official: boolean; title: string; url: string; published: string; summary: string; html?: string }
export type Raw = Omit<Item, 'source' | 'official'>

const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', processEntities: true, htmlEntities: true })
const list = <T>(x: T | T[] | undefined): T[] => (x === undefined ? [] : Array.isArray(x) ? x : [x])
const str = (x: unknown): string =>
  typeof x === 'object' && x !== null ? str((x as Record<string, unknown>)['#text'] ?? '') : String(x ?? '')

export const plain = (html: string, max = 400): string => {
  const t = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(?:x([0-9a-f]{1,6})|(\d{1,7}));/gi, (_, h, d) => { const n = h ? parseInt(h, 16) : Number(d); return n > 31 && n < 0x110000 ? String.fromCodePoint(n) : ' ' }).replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim()
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t
}

export const iso = (when: unknown): string => {
  const d = new Date(str(when))
  return Number.isNaN(d.getTime()) ? '' : d.toISOString()
}

/** RSS and Atom, reduced to the same shape. */
export function parseFeed(body: string, keepHtml = false): Raw[] {
  const html = (x: unknown) => (keepHtml ? { html: str(x) } : {})
  const doc = xml.parse(body)
  if (doc.rss?.channel) {
    return list<Record<string, unknown>>(doc.rss.channel.item).map((i) => ({
      title: plain(str(i.title)), url: str(i.link) || str(i.guid),
      published: iso(i.pubDate ?? i['dc:date']), summary: plain(str(i.description)), ...html(i.description),
    }))
  }
  if (doc.feed) {
    return list<Record<string, unknown>>(doc.feed.entry).map((e) => {
      const links = list(e.link as Record<string, string> | Record<string, string>[])
      return {
        title: plain(str(e.title)), url: (links.find((l) => l['@rel'] === 'alternate') ?? links[0])?.['@href'] ?? str(e.id),
        published: iso(e.published ?? e.updated), summary: plain(str(e.summary ?? e.content)), ...html(e.summary ?? e.content),
      }
    })
  }
  throw new Error('not an RSS or Atom feed')
}

export function parseAdvisories(body: string): Raw[] {
  return (JSON.parse(body) as Record<string, any>[]).map((a) => {
    const pkgs = [...new Set(list(a.vulnerabilities).map((v: any) => `${v.package?.ecosystem} ${v.package?.name}`))]
    return { title: `${a.severity}: ${a.summary}`, url: a.html_url, published: iso(a.published_at), summary: plain(`${pkgs.join(', ')}. ${a.description ?? ''}`) }
  })
}

export function parseKev(body: string): Raw[] {
  return (JSON.parse(body).vulnerabilities as Record<string, string>[]).map((v) => ({
    title: `Exploited in the wild: ${v.vulnerabilityName}`, url: `https://nvd.nist.gov/vuln/detail/${v.cveID}`,
    // The catalogue gives a day, not a time. Use the end of it, so nothing added today is missed.
    published: iso(`${v.dateAdded}T23:59:59Z`), summary: plain(v.shortDescription ?? ''),
  }))
}

export function parseHackerNews(body: string): Raw[] {
  return (JSON.parse(body).hits as Record<string, any>[]).map((h) => {
    const talk = `https://news.ycombinator.com/item?id=${h.objectID}`
    return { title: h.title, url: h.url || talk, published: iso(h.created_at), summary: `${h.points} points. Discussion: ${talk}` }
  })
}

/** Anthropic has no feed, so this reads the list inside its news page. */
export function parseAnthropic(body: string): Raw[] {
  const text = body.replace(/\\"/g, '"')
  const found = [...text.matchAll(/"articleType":"news","linkedUrl":[^,]*,"publishedOn":"(\d{4}-\d\d-\d\d)[^"]*"[\s\S]{0,900}?"slug":\{"_type":"slug","current":"([a-z0-9-]+)"\},"title":"([^"]+)"(?:[\s\S]{0,300}?"summary":"([^"]*)")?/g)]
  if (!found.length) throw new Error('the news page has changed')
  return found.map(([, day, slug, title, summary]) => ({ title: plain(title!), url: `https://www.anthropic.com/news/${slug}`, published: iso(`${day}T00:00:00Z`), summary: plain(summary ?? '') }))
}

/** Keeps items from the window, newest first, one per address. Drops undated items and maintenance planned for later days. */
export function recent(items: Item[], now: Date, hours: number): Item[] {
  const from = now.getTime() - hours * 3_600_000
  const until = now.getTime() + 24 * 3_600_000 // the exploited list dates items to the end of the day
  const seen = new Set<string>()
  return items
    .filter((i) => i.published && Date.parse(i.published) >= from && Date.parse(i.published) <= until && /^https?:\/\//.test(i.url))
    .sort((a, b) => b.published.localeCompare(a.published))
    .filter((i) => { const k = i.url.replace(/[?#].*$/, (q) => (q.startsWith('?id=') ? q : '')).replace(/\/$/, ''); return !seen.has(k) && !!seen.add(k) })
}
