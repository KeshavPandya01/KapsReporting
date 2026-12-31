import { useSyncExternalStore } from 'react'
import type { IconId } from './icons/ids.ts'
import type { Post } from './post.ts'
import { soundsLikeAI, topicOf, type Topic } from './art.ts'

const says = (words: RegExp) => (p: Post) => words.test(`${p.headline} ${p.affected}`)
const either = (icons: IconId[], words: RegExp) => { const w = says(words); return (p: Post) => p.icons.some((i) => icons.includes(i)) || w(p) }
type Choice = { id: string; name: string; has: (p: Post) => boolean }

/** What people build with. Words are matched as names, so "go" and "react" in a sentence don't count. */
export const STACK: (Choice & { icon: IconId })[] = [
  { id: 'javascript', name: 'JavaScript', icon: 'javascript', has: either(['javascript', 'typescript', 'npm', 'bun'], /\b(JavaScript|TypeScript|npm|Bun|Deno)\b/) },
  { id: 'react', name: 'React', icon: 'react', has: either(['react', 'nextjs'], /\b(React|Next\.js)\b(?! to)/) },
  { id: 'nodejs', name: 'Node.js', icon: 'nodejs', has: either(['nodejs', 'npm'], /\b(Node\.js|npm|Express)\b/) },
  { id: 'python', name: 'Python', icon: 'python', has: either(['python', 'pypi'], /\b(Python|PyPI|pip|Django|Flask)\b/) },
  { id: 'java', name: 'Java', icon: 'java', has: either(['java', 'kotlin'], /\b(Java|Kotlin|Spring|Maven|JVM)\b/) },
  { id: 'go', name: 'Go', icon: 'go', has: either(['go'], /\bGolang\b|\bGo \d|\(go\)/) },
  { id: 'rust', name: 'Rust', icon: 'rust', has: either(['rust'], /\b(Rust|crates\.io)\b/) },
  { id: 'php', name: 'PHP', icon: 'php', has: either(['php'], /\b(PHP|Laravel|WordPress|Composer)\b/) },
  { id: 'dotnet', name: '.NET', icon: 'code', has: either([], /\.NET\b|\bC#|\bNuGet\b/) },
  { id: 'android', name: 'Android', icon: 'android', has: either(['android', 'kotlin'], /\bAndroid\b/) },
  { id: 'apple', name: 'iOS, Mac', icon: 'apple', has: either(['apple'], /\b(iOS|iPhone|macOS|Mac|Swift|Xcode)\b/) },
  { id: 'docker', name: 'Docker', icon: 'docker', has: either(['docker'], /\b(Docker|containerd)\b/) },
  { id: 'kubernetes', name: 'Kubernetes', icon: 'kubernetes', has: either(['kubernetes'], /\b(Kubernetes|Helm)\b/) },
  { id: 'aws', name: 'AWS', icon: 'cloud', has: either([], /\b(AWS|Amazon)\b/) },
  { id: 'azure', name: 'Azure', icon: 'azure', has: either(['azure'], /\b(Azure|Entra)\b/) },
  { id: 'googlecloud', name: 'Google Cloud', icon: 'googlecloud', has: either(['googlecloud'], /\b(Google Cloud|BigQuery|Firebase)\b/) },
  { id: 'databases', name: 'Databases', icon: 'postgresql', has: either(['postgresql', 'mysql', 'mongodb', 'redis'], /\b(PostgreSQL|Postgres|MySQL|MariaDB|MongoDB|Redis|SQLite|SQL Server)\b/) },
  { id: 'linux', name: 'Linux', icon: 'linux', has: either(['linux', 'redhat'], /\b(Linux|Ubuntu|Debian|Red Hat|glibc|OpenSSH)\b/) },
  { id: 'windows', name: 'Windows', icon: 'windows', has: either(['windows'], /\bWindows\b/) },
  { id: 'github', name: 'GitHub, GitLab', icon: 'github', has: either(['gitlab', 'github'], /\b(GitHub|GitLab)\b/) },
]

const about = (...t: Topic[]) => (p: Post) => t.includes(topicOf(p))
export const TOPICS: (Choice & { topic: Topic; icon: IconId })[] = [
  { id: 'ai', name: 'AI', topic: 'ai', icon: 'ai', has: (p) => topicOf(p) === 'ai' || soundsLikeAI(p.headline) },
  { id: 'flaws', name: 'Security flaws', topic: 'flaw', icon: 'shield', has: about('flaw', 'malware') },
  { id: 'breaches', name: 'Hacks and leaks', topic: 'breach', icon: 'unlock', has: about('breach') },
  { id: 'outages', name: 'Outages', topic: 'outage', icon: 'activity', has: about('outage') },
  { id: 'releases', name: 'New releases', topic: 'release', icon: 'package', has: about('release') },
  { id: 'research', name: 'How things work', topic: 'research', icon: 'scan', has: (p) => p.kind === 'Research' },
  { id: 'india', name: 'Tech in India', topic: 'news', icon: 'globe', has: (p) => /\b(India|Indian|India's|RBI|CERT-In|UPI|Aadhaar|SEBI|crore|lakh|Jio|Bengaluru|Mumbai|Delhi)\b|₹/.test(`${p.headline} ${p.summary}`) },
]

/** asked: the questions were answered or skipped, so they don't come back by themselves. */
export type Taste = { asked: boolean; stack: string[]; topics: string[] }
export const none: Taste = { asked: false, stack: [], topics: [] }
export const hasPicks = (t: Taste) => t.stack.length + t.topics.length > 0

/** A story is for you if it is about something you use or something you asked to hear about. */
export function forYou(t: Taste): (p: Post) => boolean {
  const all = [...STACK.filter((s) => t.stack.includes(s.id)), ...TOPICS.filter((s) => t.topics.includes(s.id))]
  return (p) => all.some((c) => c.has(p))
}
/** Your stories first, everything else after them. Nothing is hidden. */
export function yoursFirst(posts: Post[], t: Taste): Post[] {
  if (!hasPicks(t)) return posts
  const mine = forYou(t)
  return [...posts.filter(mine), ...posts.filter((p) => !mine(p))]
}

const NAME = 'my-picks'
const words = (x: unknown, known: { id: string }[]) => (Array.isArray(x) ? known.map((k) => k.id).filter((id) => x.includes(id)) : [])
export function parse(raw: string | null): Taste {
  try { const x = JSON.parse(raw ?? 'null'); return x ? { asked: x.asked === true, stack: words(x.stack, STACK), topics: words(x.topics, TOPICS) } : none } catch { return none }
}
let taste = none
try { taste = parse(localStorage.getItem(NAME)) } catch { /* no storage: remembered until the page closes */ }
const watchers = new Set<() => void>()

/** Kept on this device only. */
export function choose(t: Taste) {
  taste = { ...t, asked: true }
  try { localStorage.setItem(NAME, JSON.stringify(taste)) } catch { /* private window */ }
  watchers.forEach((w) => w())
}
export const useTaste = () => useSyncExternalStore((w) => { watchers.add(w); return () => watchers.delete(w) }, () => taste)
