import { TECH } from './live.ts'
import { parseAdvisories, parseAnthropic, parseHackerNews, parseKev, type Raw } from './feeds.ts'

export type Source = { name: string; url: string; official: boolean; parse?: (body: string) => Raw[]; product?: string
  /** Titles to keep, and titles to drop, for sources that cover far more than developers need. */
  only?: RegExp; not?: RegExp }

// GitHub allows more requests when its own job identifies itself.
const token = process.env.GITHUB_TOKEN
export const read = async (url: string) => {
  const r = await fetch(url, { headers: { 'user-agent': 'dev-news-reader/0.1', ...(token && url.startsWith('https://api.github.com/') && { authorization: `Bearer ${token}` }) }, signal: AbortSignal.timeout(15_000) })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.text()
}

export const reason = (e: unknown) => (e instanceof Error ? (e.cause as Error)?.message ?? e.message : String(e))

/** Drops what a source covers beyond this app. */
export const wanted = (s: Source, title: string) => (!s.only || s.only.test(title)) && !s.not?.test(title)

/** Runs a few at a time, so no site gets a burst. */
export async function each<T>(items: T[], work: (item: T) => Promise<void>, atOnce = 6) {
  const queue = [...items]
  await Promise.all(Array.from({ length: atOnce }, async () => { for (let x = queue.shift(); x; x = queue.shift()) await work(x) }))
}

export const KEV = 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json'
export const advisories = (query: string, since: Date) =>
  `https://api.github.com/advisories?${query}&published=%3E%3D${since.toISOString().slice(0, 10)}`

const PLANNED = /maintenance|upgrade activity/i
/** General Indian news: keep attacks, outages, and the rules and systems developers here work with. */
const INDIA = /\b(breach\w*|cyber\w*|hack(?!athon)\w*|data leak\w*|leaked data|malware|ransomware|phishing|vulnerabilit\w*|zero-day|outage\w*|cert-in|dpdp|data protection|aadhaar|digilocker|upi|npci|deepfakes?|it rules|it act|open.?source|semiconductor mission|indiaai|sarvam)\b/i
/** Talks, customer stories and event posts, which every company blog has. */
const CHATTER = /podcast|webinar|episode|newsletter|recap|customer stor|meet the|join us|year in review|wrapping up|top \d+|\bevents?\b|conference|summit|election|office hours/i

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
    // AI companies
    { name: 'Anthropic', official: true, parse: parseAnthropic, not: CHATTER, url: 'https://www.anthropic.com/news' },
    { name: 'Mistral AI', official: true, not: CHATTER, url: 'https://mistral.ai/rss.xml' },
    { name: 'Hugging Face', official: true, not: CHATTER, url: 'https://huggingface.co/blog/feed.xml' },
    { name: 'NVIDIA Developer', official: true, not: CHATTER, url: 'https://developer.nvidia.com/blog/feed/' },
    // clouds and security teams
    { name: 'Microsoft Security', official: true, not: CHATTER, url: 'https://www.microsoft.com/en-us/security/blog/feed/' },
    { name: 'AWS', official: true, not: /now available in|additional (aws )?regions?|expands? (to|availability)|\bregions?$|connect customer/i, url: 'https://aws.amazon.com/about-aws/whats-new/recent/feed/' },
    { name: 'AWS blog', official: true, not: CHATTER, url: 'https://aws.amazon.com/blogs/aws/feed/' },
    { name: 'AWS security', official: true, url: 'https://aws.amazon.com/security/security-bulletins/rss/feed/' },
    { name: 'Azure updates', official: true, only: /generally available|retire|deprecat/i, url: 'https://www.microsoft.com/releasecommunications/api/v2/azure/rss' },
    { name: 'Google Project Zero', official: true, url: 'https://googleprojectzero.blogspot.com/feeds/posts/default' },
    { name: 'OpenSSF', official: true, not: CHATTER, url: 'https://openssf.org/feed/' },
    { name: 'PyPI blog', official: true, url: 'https://blog.pypi.org/feed_rss_created.xml' },
    // more languages and tools
    { name: 'Meta Engineering', official: true, not: CHATTER, url: 'https://engineering.fb.com/feed/' },
    { name: 'Docker', official: true, not: CHATTER, url: 'https://www.docker.com/blog/feed/' },
    { name: 'Terraform releases', official: true, product: 'Terraform', not: /alpha|beta|rc\d/i, url: 'https://github.com/hashicorp/terraform/releases.atom' },
    { name: 'GitLab releases', official: true, url: 'https://about.gitlab.com/all-releases.xml' },
    { name: 'Next.js', official: true, url: 'https://nextjs.org/feed.xml' },
    { name: 'Angular', official: true, not: CHATTER, url: 'https://blog.angular.dev/feed' },
    { name: 'Svelte', official: true, url: 'https://svelte.dev/blog/rss.xml' },
    { name: 'Deno', official: true, url: 'https://deno.com/feed' },
    { name: 'Django', official: true, not: /election|board|conduct|fundrais|djangocon|sponsor/i, url: 'https://www.djangoproject.com/rss/weblog/' },
    { name: '.NET', official: true, not: CHATTER, url: 'https://devblogs.microsoft.com/dotnet/feed/' },
    { name: 'VS Code', official: true, not: /insiders/i, url: 'https://code.visualstudio.com/feed.xml' },
    { name: 'Java', official: true, not: CHATTER, url: 'https://inside.java/feed.xml' },
    { name: 'Spring', official: true, not: CHATTER, url: 'https://spring.io/blog.atom' },
    { name: 'Kotlin', official: true, not: CHATTER, url: 'https://blog.jetbrains.com/kotlin/feed/' },
    { name: 'Swift', official: true, url: 'https://www.swift.org/atom.xml' },
    { name: 'Android Developers', official: true, not: CHATTER, url: 'https://android-developers.googleblog.com/feeds/posts/default' },
    { name: 'Apple Developer', official: true, only: /sdk|xcode|swift|app store|requirement|guideline|security|deprecat|api|age assurance/i, url: 'https://developer.apple.com/news/rss/news.rss' },
    { name: 'Chrome releases', official: true, only: /^stable channel update for desktop/i, product: 'Chrome', url: 'https://chromereleases.googleblog.com/feeds/posts/default' },
    // more outages
    ...([['Slack', 'https://slack-status.com/feed/rss'], ['Stripe', 'https://www.stripestatus.com/history.rss'], ['Supabase', 'https://status.supabase.com/history.rss'],
      ['MongoDB', 'https://status.mongodb.com/history.rss'], ['Netlify', 'https://www.netlifystatus.com/history.rss'], ['GitLab', 'https://status.gitlab.com/pages/5b36dc6502d06804c08349f7/rss'],
      ['PyPI', 'https://status.python.org/history.rss'], ['Bitbucket', 'https://bitbucket.status.atlassian.com/history.rss'], ['DigitalOcean', 'https://status.digitalocean.com/history.rss'],
      ['Datadog', 'https://status.datadoghq.com/history.rss'], ['Discord', 'https://discordstatus.com/history.rss'], ['Figma', 'https://status.figma.com/history.rss']] as const)
      .map(([n, url]) => ({ name: `${n} status`, official: true, not: PLANNED, url })),
    // leads only: always find the official source before writing
    { name: 'BleepingComputer', official: false, url: 'https://www.bleepingcomputer.com/feed/' },
    { name: 'Krebs on Security', official: false, url: 'https://krebsonsecurity.com/feed/' },
    { name: 'The Hacker News', official: false, not: /webinar|weekly recap|\bhow to\b|guide|expert/i, url: 'https://feeds.feedburner.com/TheHackersNews' },
    { name: 'SecurityWeek', official: false, not: /in other news|webinar|funding|raises|acquire/i, url: 'https://www.securityweek.com/feed/' },
    { name: 'The Register', official: false, only: TECH, url: 'https://www.theregister.com/headlines.atom' },
    { name: 'InfoQ', official: false, not: /^(article|podcast|presentation|mini book)\b/i, url: 'https://feed.infoq.com/' },
    { name: 'MediaNama', official: false, only: INDIA, url: 'https://www.medianama.com/feed/' },
    { name: 'ETtech', official: false, only: INDIA, url: 'https://economictimes.indiatimes.com/tech/rssfeeds/13357270.cms' },
    { name: 'The Hindu', official: false, only: INDIA, url: 'https://www.thehindu.com/sci-tech/technology/feeder/default.rss' },
    { name: 'The Indian Express', official: false, only: INDIA, url: 'https://indianexpress.com/section/technology/feed/' },
    { name: 'Inc42', official: false, only: INDIA, url: 'https://inc42.com/feed/' },
    { name: 'Hacker News', official: false, parse: parseHackerNews, url: `https://hn.algolia.com/api/v1/search_by_date?tags=story&hitsPerPage=60&numericFilters=points%3E100,created_at_i%3E${Math.floor(since.getTime() / 1000)}` },
  ]
}
