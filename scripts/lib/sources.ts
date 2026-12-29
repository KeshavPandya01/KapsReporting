import { parseAdvisories, parseHackerNews, parseKev, type Raw } from './feeds.ts'

export type Source = { name: string; url: string; official: boolean; parse?: (body: string) => Raw[]; product?: string }

// GitHub allows more requests when its own job identifies itself.
const token = process.env.GITHUB_TOKEN
export const read = async (url: string) => {
  const r = await fetch(url, { headers: { 'user-agent': 'dev-news-reader/0.1', ...(token && url.startsWith('https://api.github.com/') && { authorization: `Bearer ${token}` }) }, signal: AbortSignal.timeout(15_000) })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.text()
}

export const reason = (e: unknown) => (e instanceof Error ? (e.cause as Error)?.message ?? e.message : String(e))

/** Runs a few at a time, so no site gets a burst. */
export async function each<T>(items: T[], work: (item: T) => Promise<void>, atOnce = 6) {
  const queue = [...items]
  await Promise.all(Array.from({ length: atOnce }, async () => { for (let x = queue.shift(); x; x = queue.shift()) await work(x) }))
}

export const KEV = 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json'
export const advisories = (query: string, since: Date) =>
  `https://api.github.com/advisories?${query}&published=%3E%3D${since.toISOString().slice(0, 10)}`

export function sourcesSince(since: Date): Source[] {
  return [
    // vulnerabilities
    { name: 'GitHub advisories, critical', official: true, parse: parseAdvisories, url: advisories('type=reviewed&severity=critical&per_page=30', since) },
    { name: 'GitHub advisories, high', official: true, parse: parseAdvisories, url: advisories('type=reviewed&severity=high&per_page=30', since) },
    { name: 'GitHub malware', official: true, parse: parseAdvisories, url: advisories('type=malware&per_page=20', since) },
    { name: 'CISA exploited list', official: true, parse: parseKev, url: KEV },
    // outages
    { name: 'Azure status', official: true, url: 'https://azure.status.microsoft/en-us/status/feed/' },
    { name: 'AWS status', official: true, url: 'https://status.aws.amazon.com/rss/all.rss' },
    { name: 'Google Cloud status', official: true, url: 'https://status.cloud.google.com/en/feed.atom' },
    { name: 'GitHub status', official: true, url: 'https://www.githubstatus.com/history.rss' },
    { name: 'Cloudflare status', official: true, url: 'https://www.cloudflarestatus.com/history.rss' },
    { name: 'npm status', official: true, url: 'https://status.npmjs.org/history.rss' },
    { name: 'Claude status', official: true, url: 'https://status.claude.com/history.rss' },
    { name: 'OpenAI status', official: true, url: 'https://status.openai.com/history.rss' },
    { name: 'Vercel status', official: true, url: 'https://www.vercel-status.com/history.rss' },
    // AI
    { name: 'OpenAI', official: true, url: 'https://openai.com/news/rss.xml' },
    { name: 'Google AI', official: true, url: 'https://blog.google/technology/ai/rss/' },
    { name: 'Google DeepMind', official: true, url: 'https://deepmind.google/blog/rss.xml' },
    // languages and tools
    { name: 'Python', official: true, url: 'https://blog.python.org/rss.xml' },
    { name: 'Node.js', official: true, url: 'https://nodejs.org/en/feed/blog.xml' },
    { name: 'TypeScript', official: true, url: 'https://devblogs.microsoft.com/typescript/feed/' },
    { name: 'React', official: true, url: 'https://react.dev/rss.xml' },
    { name: 'Go', official: true, url: 'https://go.dev/blog/feed.atom' },
    { name: 'Rust', official: true, url: 'https://blog.rust-lang.org/feed.xml' },
    { name: 'Kubernetes', official: true, url: 'https://kubernetes.io/feed.xml' },
    { name: 'GitHub changelog', official: true, url: 'https://github.blog/changelog/feed/' },
    { name: 'PostgreSQL', official: true, url: 'https://www.postgresql.org/news.rss' },
    { name: 'PHP', official: true, url: 'https://www.php.net/feed.atom' },
    { name: 'Ruby', official: true, url: 'https://www.ruby-lang.org/en/feeds/news.rss' },
    { name: 'WebKit', official: true, url: 'https://webkit.org/feed/' },
    { name: 'Cloudflare blog', official: true, url: 'https://blog.cloudflare.com/rss/' },
    { name: 'Bun releases', official: true, product: 'Bun', url: 'https://github.com/oven-sh/bun/releases.atom' },
    { name: 'Claude Code releases', official: true, product: 'Claude Code', url: 'https://github.com/anthropics/claude-code/releases.atom' },
    // leads only: always find the official source before writing
    { name: 'BleepingComputer', official: false, url: 'https://www.bleepingcomputer.com/feed/' },
    { name: 'Krebs on Security', official: false, url: 'https://krebsonsecurity.com/feed/' },
    { name: 'Hacker News', official: false, parse: parseHackerNews, url: `https://hn.algolia.com/api/v1/search_by_date?tags=story&hitsPerPage=60&numericFilters=points%3E100,created_at_i%3E${Math.floor(since.getTime() / 1000)}` },
  ]
}
