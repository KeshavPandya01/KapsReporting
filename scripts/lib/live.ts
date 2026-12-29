import type { LiveItem } from '../../src/content/live.ts'
import type { IconId } from '../../src/icons/ids.ts'
import { iso, plain, type Item } from './feeds.ts'

const cut = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : s)

/** First match wins, so the more specific names come first. */
const ICONS: [RegExp, IconId][] = [
  [/\bclaude\b/i, 'claude'], [/anthropic/i, 'anthropic'], [/gemini/i, 'gemini'], [/ansible/i, 'ansible'], [/citrix|xenmobile|netscaler/i, 'citrix'],
  [/sonicwall/i, 'sonicwall'], [/red ?hat/i, 'redhat'], [/hugging ?face/i, 'huggingface'], [/mistral/i, 'mistral'], [/deepseek/i, 'deepseek'], [/nvidia|cuda/i, 'nvidia'],
  [/next\.?js/i, 'nextjs'], [/node\.?js/i, 'nodejs'], [/\breact\b/i, 'react'], [/typescript/i, 'typescript'], [/kubernetes|\bk8s\b/i, 'kubernetes'], [/docker/i, 'docker'],
  [/postgres/i, 'postgresql'], [/mysql/i, 'mysql'], [/mongodb/i, 'mongodb'], [/redis/i, 'redis'], [/pypi/i, 'pypi'], [/python/i, 'python'], [/\bnpm\b/i, 'npm'], [/\brust\b/i, 'rust'],
  [/\bgolang\b|\bgo \d/i, 'go'], [/gitlab/i, 'gitlab'], [/github/i, 'github'], [/cloudflare/i, 'cloudflare'], [/vercel/i, 'vercel'], [/okta/i, 'okta'], [/1password/i, '1password'],
  [/azure/i, 'azure'], [/google cloud|\bgcp\b/i, 'googlecloud'], [/google/i, 'google'], [/linux|debian|ubuntu/i, 'linux'], [/firefox|mozilla/i, 'firefox'], [/chrome|chromium/i, 'chrome'],
  [/android/i, 'android'], [/iphone|ios\b|macos|apple/i, 'apple'], [/vs ?code/i, 'vscode'], [/windows|microsoft|exchange online/i, 'windows'], [/openai|gpt|\bllms?\b|\bai\b|language model/i, 'ai'],
  [/ssh|password|credential|certificate/i, 'key'], [/breach|hack|exploit|vulnerab|malware|attack/i, 'shield'],
]
const ECOSYSTEM: Record<string, IconId> = { npm: 'npm', pip: 'pypi', go: 'go', rust: 'rust', maven: 'java', composer: 'php', rubygems: 'ruby', nuget: 'windows', actions: 'github' }
export const iconFor = (text: string, fallback: IconId): IconId => ICONS.find(([re]) => re.test(text))?.[1] ?? fallback

/** Hacker News carries everything. This keeps what a developer would call tech news. */
const TECH = /\b(ai|llms?|gpt|openai|claude|anthropic|gemini|deepseek|mistral|language models?|open.?source|open.?weights?|software|code|coding|programm\w*|developers?|compilers?|kernel|linux|unix|bsd|windows|macos|android|ios|browsers?|firefox|chrome|webkit|javascript|typescript|node|deno|bun|python|rust|golang|zig|java|kotlin|swift|php|ruby|sql\w*|postgres\w*|mysql|redis|database|api|sdk|cli|git|github|gitlab|npm|pypi|docker|kubernetes|aws|azure|cloudflare|servers?|cloud|outage|breach|hack\w*|vulnerabilit\w*|exploit\w*|malware|security|encryption|ssh|openssh|tls|dns|gpus?|cpus?|nvidia|risc-v|arm64|webassembly|wasm|three\.js|react|vue|css|html|framework|library|debug\w*|algorithm|self.?host\w*)\b/i
export const isTech = (title: string) => TECH.test(title)

/** Planned work at one data centre, such as "DFW (Dallas) on 2026-12-30". */
const ROUTINE = /^[A-Z]{3} \(.+\) on \d{4}-|scheduled maintenance|^maintenance\b/i

export function fromFeed(i: Item): LiveItem | undefined {
  const status = / status$/.test(i.source)
  const hn = i.source === 'Hacker News'
  if (!i.title || (status && ROUTINE.test(i.title)) || (hn && !isTech(i.title))) return
  const by = hn ? 'code' : iconFor(i.source, status ? 'cloud' : 'code')
  const item: LiveItem = {
    id: i.url, kind: hn ? 'Discussion' : status ? 'Outage' : i.official ? 'Announcement' : 'News',
    icon: status ? by : iconFor(i.title, by), title: cut(i.title, 160), source: i.source, official: i.official, url: i.url, at: i.published,
  }
  // Short extracts only from a maker's own feed. News sites get a headline and a link.
  if (i.official && i.summary) item.text = cut(i.summary, 240)
  if (hn) item.text = `${i.summary.split(' points')[0]} points on Hacker News.`
  return item
}

/** The exploited list is an official record of attacks that are already happening. */
export function fromKev(body: string): LiveItem[] {
  return (JSON.parse(body).vulnerabilities as Record<string, string>[]).map((v) => ({
    id: v.cveID!, kind: 'Vulnerability', icon: iconFor(`${v.vendorProject} ${v.product}`, 'alert'), urgent: true, official: true, dayOnly: true,
    title: cut(`Attackers are using a flaw in ${v.vendorProject === v.product ? v.product : `${v.vendorProject} ${v.product}`}`, 160),
    source: 'CISA', url: `https://nvd.nist.gov/vuln/detail/${v.cveID}`, at: iso(`${v.dateAdded}T00:00:00Z`),
    text: cut(plain(v.shortDescription ?? '', 600), 240), affected: cut(`${v.product}, ${v.cveID}`, 90),
  }))
}

const parts = (v: string) => v.split(/[.\-+]/).map((x) => (/^\d+$/.test(x) ? Number(x) : -1))
export const newer = (a: string, b: string) => {
  const [x, y] = [parts(a), parts(b)]
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0)
  return false
}

type Advisory = {
  ghsa_id: string; summary: string; severity: string; type: string; html_url: string; published_at: string; withdrawn_at: string | null
  cvss?: { score: number | null }; vulnerabilities: { package: { ecosystem: string; name: string }; first_patched_version: string | null }[]
}

/** One card per package per day, however many flaws were published for it. */
export function fromAdvisories(all: Advisory[], downloads: (pkg: string) => number): LiveItem[] {
  const groups = new Map<string, Advisory[]>()
  for (const a of all) {
    const p = a.vulnerabilities[0]?.package
    if (!p || a.withdrawn_at || a.type !== 'reviewed') continue
    const known = p.ecosystem === 'npm' ? downloads(p.name) >= 50_000 : (a.cvss?.score ?? 0) >= 8
    if (a.severity !== 'critical' && !known) continue
    const key = `${p.ecosystem}/${p.name}/${a.published_at.slice(0, 10)}`
    groups.set(key, [...(groups.get(key) ?? []), a])
  }
  return [...groups].map(([id, list]) => {
    const { ecosystem, name } = list[0]!.vulnerabilities[0]!.package
    const lead = list.find((a) => a.severity === 'critical') ?? list[0]!
    const fixes = list.map((a) => a.vulnerabilities.find((v) => v.package.name === name)?.first_patched_version)
    const best = fixes.reduce<string | undefined>((m, f) => (f && (!m || newer(f, m)) ? f : m), undefined)
    return {
      id, kind: 'Vulnerability', icon: ECOSYSTEM[ecosystem.toLowerCase()] ?? 'package', official: true, source: 'GitHub advisories',
      title: cut(list.length > 1 ? `${list.length} security flaws found in ${name}` : lead.summary.trim(), 160),
      ...(list.length > 1 && { text: cut(`Including: ${lead.summary.trim()}`, 240) }),
      url: lead.html_url, at: iso(list.map((a) => a.published_at).sort().at(-1)), affected: cut(`${name} (${ecosystem})`, 90),
      fixed: best && fixes.every(Boolean) ? cut(`${best} or newer`, 60) : best ? `Some fixed in ${cut(best, 40)}` : 'No fix listed yet',
      ...(lead.severity === 'critical' && { urgent: true }),
    } satisfies LiveItem
  })
}

/** Dozens of throwaway packages are removed daily, so they share one card per registry per day. */
export function fromMalware(all: Advisory[]): LiveItem[] {
  const groups = new Map<string, Advisory[]>()
  for (const a of all) {
    const e = a.vulnerabilities[0]?.package.ecosystem
    if (e && !a.withdrawn_at) { const k = `${e}/${a.published_at.slice(0, 10)}`; groups.set(k, [...(groups.get(k) ?? []), a]) }
  }
  return [...groups].map(([key, list]) => {
    const e = key.split('/')[0]!
    const names = [...new Set(list.map((a) => a.vulnerabilities[0]!.package.name))]
    return {
      id: `malware/${key}`, kind: 'Malware', icon: ECOSYSTEM[e.toLowerCase()] ?? 'package', official: true, source: 'GitHub advisories',
      title: names.length > 1 ? `${names.length} malicious ${e} packages reported` : cut(`Malicious ${e} package reported: ${names[0]}`, 160),
      text: cut(`${names.slice(0, 6).join(', ')}${names.length > 6 ? ` and ${names.length - 6} more` : ''}.`, 240),
      url: names.length > 1 ? `https://github.com/advisories?query=type%3Amalware+ecosystem%3A${encodeURIComponent(e)}` : list[0]!.html_url,
      at: iso(list.map((a) => a.published_at).sort().at(-1)),
    } satisfies LiveItem
  })
}

const address = (u: string) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\?(?!id=|query=).*$/, '').replace(/[#].*$/, '').replace(/\/$/, '')

/** Newest first, one card per id and address, nothing older than the window or dated in the future. Earlier lists win ties. */
export function merge(lists: LiveItem[][], now: Date, days: number): LiveItem[] {
  const from = now.getTime() - days * 86_400_000
  const seen = new Set<string>()
  return lists.flat()
    .filter((i) => { const t = Date.parse(i.at); return t >= from && t <= now.getTime() + 60_000 })
    .filter((i) => { const k = [i.id, address(i.url)]; const dup = k.some((x) => seen.has(x)); k.forEach((x) => seen.add(x)); return !dup })
    .sort((a, b) => b.at.localeCompare(a.at))
}
