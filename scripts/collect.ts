// Reads the feeds below and saves everything from the last 24 hours to inbox/.
// These are leads, not stories: someone still has to check and write them (docs/editor.md).
import { mkdirSync, writeFileSync } from 'node:fs'
import { parseAdvisories, parseFeed, parseHackerNews, parseKev, recent, type Item } from './lib/feeds.ts'

const hours = Number(process.argv[2] ?? 24)
if (!(hours > 0)) { console.error('Usage: npm run collect -- [hours]'); process.exit(1) }
const now = new Date()
const since = new Date(now.getTime() - hours * 3_600_000)
const day = since.toISOString().slice(0, 10)

type Source = { name: string; url: string; official: boolean; parse?: typeof parseFeed }
const sources: Source[] = [
  // vulnerabilities
  { name: 'GitHub advisories, critical', official: true, parse: parseAdvisories, url: `https://api.github.com/advisories?type=reviewed&severity=critical&per_page=30&published=%3E%3D${day}` },
  { name: 'GitHub advisories, high', official: true, parse: parseAdvisories, url: `https://api.github.com/advisories?type=reviewed&severity=high&per_page=30&published=%3E%3D${day}` },
  { name: 'GitHub malware', official: true, parse: parseAdvisories, url: `https://api.github.com/advisories?type=malware&per_page=20&published=%3E%3D${day}` },
  { name: 'CISA exploited list', official: true, parse: parseKev, url: 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json' },
  // outages
  { name: 'Azure status', official: true, url: 'https://azure.status.microsoft/en-us/status/feed/' },
  { name: 'AWS status', official: true, url: 'https://status.aws.amazon.com/rss/all.rss' },
  { name: 'Google Cloud status', official: true, url: 'https://status.cloud.google.com/en/feed.atom' },
  { name: 'GitHub status', official: true, url: 'https://www.githubstatus.com/history.rss' },
  { name: 'Cloudflare status', official: true, url: 'https://www.cloudflarestatus.com/history.rss' },
  { name: 'npm status', official: true, url: 'https://status.npmjs.org/history.rss' },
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
  // leads only: always find the official source before writing
  { name: 'BleepingComputer', official: false, url: 'https://www.bleepingcomputer.com/feed/' },
  { name: 'Hacker News', official: false, parse: parseHackerNews, url: `https://hn.algolia.com/api/v1/search_by_date?tags=story&hitsPerPage=60&numericFilters=points%3E100,created_at_i%3E${Math.floor(since.getTime() / 1000)}` },
]

const failed: string[] = []
const found: Item[] = []
const queue = [...sources]
async function worker() {
  for (let s = queue.shift(); s; s = queue.shift()) {
    const { name, official, url, parse = parseFeed } = s
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'dev-news-reader/0.1' }, signal: AbortSignal.timeout(15_000) })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      found.push(...parse(await r.text()).map((i) => ({ source: name, official, ...i })))
    } catch (e) { failed.push(`${name}: ${e instanceof Error ? (e.cause as Error)?.message ?? e.message : e}`) }
  }
}
await Promise.all(Array.from({ length: 6 }, worker))

const items = recent(found, now, hours)
const dir = new URL('../inbox/', import.meta.url)
mkdirSync(dir, { recursive: true })
const file = `${now.toISOString().slice(0, 10)}.json`
writeFileSync(new URL(file, dir), JSON.stringify({ collected: now.toISOString(), hours, failed, items }, null, 2) + '\n')

for (const { name } of sources) {
  const mine = items.filter((i) => i.source === name)
  if (mine.length) console.log(`\n${name} (${mine.length})\n${mine.slice(0, 6).map((i) => `  ${i.title.slice(0, 110)}`).join('\n')}`)
}
console.log(`\n${items.length} leads from ${sources.length - failed.length} of ${sources.length} sources, saved to inbox/${file}`)
if (failed.length) console.error(`Could not read:\n  ${failed.join('\n  ')}`)
if (failed.length === sources.length) process.exit(1)
