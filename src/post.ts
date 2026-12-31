import { giveStock } from './stock.ts'
import type { Edition, Figure, Story, Written } from './content/schema.ts'
import type { Detail, LiveItem } from './content/live.ts'
import { ago, date } from './ago.ts'
import { key } from './key.ts'
import { alike } from './related.ts'

type Source = { title: string; url: string }
/** Every story has this shape, whether it was written by hand or put together from a source. */
export type Post = {
  id: string
  /** Other links that lead to this story, because their reports were joined into it. */
  also: string[]
  at: string
  kind: string
  urgency: 'act-now' | 'plan' | 'know'
  ongoing?: boolean
  icons: Story['icons']
  /** The source's own preview picture. It is loaded from the source and credited to it. */
  picture?: { url: string; from: string }
  /** Our own free photo, for when there is no picture or it can't be used. */
  stock?: string
  headline: string
  summary: string
  affected: string
  when?: string
  dayOnly?: boolean
  affectsYou: string
  action: string
  figure: Figure
  how?: { title: string; steps?: Story['steps']; text?: string; credit?: string }
  flaws?: Source[]
  check?: { code?: string; table?: { head: string[]; rows: string[][] }; list?: string[] }
  timeline?: Story['timeline']
  unclear?: string[]
  trust: string
  sources: Source[]
}

export const whenOf = (p: Post) => p.when ?? (p.dayOnly ? date(p.at) : `${date(p.at)}, ${ago(p.at)}`)

const siteOf = (url: string) => new URL(url).hostname.replace(/^www\./, '')
const pictureOf = (i: LiveItem): Post['picture'] => (i.image ? { url: i.image, from: siteOf(i.url) } : undefined)

export function fromStory(s: Story, day: string): Post {
  const { steps, ...rest } = s
  const events = ['Breach', 'Outage', 'Vulnerability', 'Privacy', 'News']
  return { ...rest, also: [], at: s.at ?? `${day}T00:00:00.000Z`, how: { title: events.includes(s.kind) ? 'How it happened' : s.kind === 'Research' ? 'How it works' : 'What changes', steps } }
}

const NAMES: Partial<Record<Story['icons'][number], string>> = {
  nodejs: 'Node.js', npm: 'npm', github: 'GitHub', gitlab: 'GitLab', postgresql: 'PostgreSQL', mysql: 'MySQL', mongodb: 'MongoDB', pypi: 'PyPI', php: 'PHP', nextjs: 'Next.js',
  typescript: 'TypeScript', javascript: 'JavaScript', googlecloud: 'Google Cloud', vscode: 'VS Code', nvidia: 'NVIDIA', '1password': '1Password', huggingface: 'Hugging Face',
  deepseek: 'DeepSeek', redhat: 'Red Hat', ansible: 'Ansible', citrix: 'Citrix', google: 'Google', gemini: 'Google Gemini', claude: 'Claude', anthropic: 'Anthropic', mistral: 'Mistral AI',
  apple: 'Apple devices', android: 'Android', windows: 'Microsoft products', linux: 'Linux', python: 'Python', rust: 'Rust', go: 'Go', react: 'React', docker: 'Docker', kubernetes: 'Kubernetes',
  redis: 'Redis', cloudflare: 'Cloudflare', vercel: 'Vercel', okta: 'Okta', azure: 'Azure', firefox: 'Firefox', chrome: 'Chrome', ruby: 'Ruby', java: 'Java', bun: 'Bun',
}

function attack(route: NonNullable<Detail['route']>): Figure {
  const at = (label: string) => route.find((r) => r.label === label)
  const reach = [at('Read your data') && 'read', at('Change your data') && 'changed'].filter(Boolean).join(' and ')
  const items: Extract<Figure, { type: 'path' }>['items'] = route.filter((r) => ['Attacker', 'Signing in', 'Someone’s click'].includes(r.label) || (r.label === 'Special setup' && r.good)).map(({ label, note, icon }) => ({ label, note, icon }))
  if (reach) items.push({ label: 'Your data', note: `Can be ${reach}`, icon: 'database' })
  if (at('Take it down')) items.push({ label: 'Your service', note: 'Can be stopped', icon: 'server' })
  return { type: 'path', caption: 'What an attacker needs, and what they can reach. Read from the official severity rating.', items }
}

const pathOf = (caption: string, items: Extract<Figure, { type: 'path' }>['items']): Figure => ({ type: 'path', caption, items })
const short = (t: string, max: number) => (t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t)

export function fromLive(i: LiveItem): Post | undefined {
  const d = i.detail ?? {}
  const about = i.about?.replace(/^link to:?\s*/i, '').replace(/^https?:\S+$/, '') // some pages describe themselves with only a link
  const summary = about || (i.kind === 'Discussion' ? '' : i.text) || (i.kind === 'Vulnerability' ? d.text : '')
  if (!summary) return undefined // a bare title can't be a story
  const name = i.affected?.replace(/ \([^)]*\)$|, CVE-.*$/, '') ?? NAMES[i.icon]
  const links: Source[] = [{ title: i.official ? i.source : `${i.source === 'Hacker News' ? '' : `${i.source}, `}${new URL(i.url).hostname.replace(/^www\./, '')}`, url: i.url }, ...(d.links ?? [])]
  const base = {
    id: key(i.id), also: [], at: i.at, dayOnly: i.dayOnly, icons: [i.icon], headline: i.title, summary, sources: links,
    affected: i.affected ?? name ?? 'Not stated in the report',
    ...(d.flaws && { flaws: d.flaws }),
  }
  const how = (title: string) => (d.text && !d.text.startsWith(summary.replace(/…$/, '').slice(0, 80)) ? { title, text: d.text, credit: d.credit } : undefined)

  if (i.kind === 'Vulnerability' && i.source === 'CISA') return {
    ...base, kind: 'Vulnerability', urgency: 'act-now', summary: d.text ?? summary, trust: 'Confirmed by the US cyber security agency, CISA',
    affectsYou: `Yes, if you or your company run ${name}.`, action: d.todo?.[0] ?? 'Install the maker’s update.',
    figure: pathOf('CISA only lists a flaw when it has proof of real attacks.', [
      { label: 'The flaw', note: i.affected?.match(/CVE-[\d-]+/)?.[0] ?? 'Known', icon: 'alert' }, { label: 'Real attacks', note: 'Happening now', icon: 'person' },
      { label: 'Added to the list', note: date(i.at), icon: 'scan' }, ...(d.due ? [{ label: 'US offices fix by', note: date(`${d.due}T00:00:00Z`), icon: 'shield' as const, held: true }] : [])]),
    check: { list: d.todo ?? [] },
  }
  if (i.kind === 'Vulnerability') {
    const none = /^No fix/.test(i.fixed ?? ''), some = i.fixed?.match(/^Some fixed in (.+)/)?.[1]
    const v = d.versions?.[0]
    return {
      ...base, kind: 'Vulnerability', urgency: i.urgent ? 'act-now' : 'plan', trust: 'Confirmed in GitHub’s security database',
      affectsYou: `Yes, if your project uses ${name}${v && d.versions!.length === 1 ? ` ${v.affected}` : ''}, directly or through another package.`,
      action: none ? 'No fix is listed yet. Check whether you can remove it or keep it away from outside input.' : some ? `Update to ${some}, then watch for a fix for the rest.` : `Update ${name} to ${i.fixed}.`,
      figure: d.route ? attack(d.route) : { type: 'diff', caption: 'The versions to leave, and the one to move to.', lines: [{ sign: '-', text: short(`${name} ${v?.affected ?? ''}`, 60) }, ...(none ? [] : [{ sign: '+' as const, text: short(`${name} ${some ?? i.fixed}`, 60) }])] },
      how: how('How it happened'),
      check: { code: d.check, ...(d.versions && { table: { head: ['Package', 'Affected', 'Fixed in'], rows: d.versions.map((x) => [x.name, x.affected, x.fixed]) } }),
        list: [...(d.score ? [`Official severity: ${d.score} out of 10`] : []), ...(d.weakness ? [`Type of mistake: ${d.weakness.join(', ')}`] : [])] },
    }
  }
  if (i.kind === 'Malware') return {
    ...base, kind: 'Malware', urgency: 'act-now', summary: d.text ? `${d.text.split('. ')[0]}. Reported: ${summary}` : summary, trust: 'Confirmed in GitHub’s security database',
    affected: 'Anyone who installed one of them', affectsYou: 'Only if one of these names is in your lock file.', action: d.todo?.[1] ?? 'Remove the package.',
    figure: { type: 'diff', caption: 'Remove these if you find them.', lines: (d.flaws ?? []).slice(0, 6).map((f) => ({ sign: '-' as const, text: short(f.title, 40) })) },
    how: how('How it happened'), check: { list: d.todo ?? [] },
  }
  if (i.kind === 'Outage') {
    const who = i.source.replace(/ status$/, ''), u = d.updates ?? []
    const seen = u.length > 6 ? [u[0]!, ...u.slice(-5)] : u
    return {
      ...base, kind: 'Outage', urgency: i.ongoing ? 'act-now' : 'know', ongoing: i.ongoing, affected: who, trust: `Confirmed by ${who} on its own status page`,
      affectsYou: i.ongoing ? `Yes, if you use this part of ${who} right now.` : `Only if you used this part of ${who} at the time.`,
      action: i.ongoing ? 'Follow the status page, and hold back risky releases until it’s fixed.' : 'Nothing now. Check anything that ran at that time.',
      figure: pathOf(`What ${who} reported, in order.`, [
        ...(seen.length ? seen.map((x, n) => ({ label: short(x.state, 20), note: x.when, icon: 'activity' as const, ...(n === seen.length - 1 && !i.ongoing && seen.length > 1 && { held: true }) })) : [{ label: 'Reported', note: date(i.at), icon: 'activity' as const }]),
        ...(seen.length < 2 ? [{ label: i.ongoing ? 'Fix' : 'Working again', note: i.ongoing ? 'Not yet' : ago(i.at), icon: 'server' as const, held: true }] : [])]),
      ...(u.length > 1 && { how: { title: 'How it happened', steps: u.map((x) => ({ title: x.state, body: x.text, note: x.when })), credit: d.credit } }),
    }
  }
  const official = i.kind === 'Announcement'
  return {
    ...base, kind: official ? 'Release' : i.kind === 'Discussion' ? 'Developer talk' : 'News', urgency: 'know',
    trust: official ? `Published by ${i.source}` : `Reported by ${links[0]!.title}. We haven’t confirmed it ourselves.`,
    affectsYou: official ? `Possibly, if you use ${name ?? i.source}.` : name ? `Possibly, if you use ${name}. The report’s summary doesn’t say more.` : 'The report’s summary doesn’t say.',
    action: official ? 'Read the notes before you update anything.' : 'Read the full story before you act on it.',
    affected: name ?? (official ? i.source : base.affected),
    figure: reports([{ label: official ? i.source : short(new URL(i.url).hostname.replace(/^www\./, ''), 24), at: i.at }], official),
    ...(i.kind === 'Discussion' && i.text && { check: { list: [i.text] } }),
  }
}

type Report = { label: string; at: string }
function reports(list: Report[], official: boolean): Figure {
  const inOrder = [...list].sort((a, b) => a.at.localeCompare(b.at)).slice(0, 5)
  return pathOf('Who has reported this so far, first to last.', [
    ...inOrder.map((r) => ({ label: r.label, note: date(r.at), icon: 'globe' as const })),
    { label: 'Official word', note: official ? 'Yes, this is it' : 'Not seen by us', icon: 'shield', held: true }])
}

/** Kinds that come from an official record. Its facts always win; the writer only adds the explanation. */
export const RECORDS = new Set(['Vulnerability', 'Malware', 'Outage'])
const explained = (p: Post, s: Post): Post => (!RECORDS.has(p.kind) ? s : {
  ...s, id: p.id, icons: p.icons, kind: p.kind, urgency: p.urgency, ongoing: p.ongoing, dayOnly: p.dayOnly, sources: p.sources, flaws: p.flaws,
  trust: `${p.trust}. AI wrote the explanation from that record.`,
  ...(p.kind === 'Malware' && { figure: p.figure, affected: p.affected }),
  ...(p.kind === 'Vulnerability' && p.flaws && { affected: p.affected, action: p.action }),
  check: { ...p.check, list: [...(p.check?.list ?? []).filter((x) => /^(Official severity|Type of mistake)/.test(x)), ...(s.check?.list ?? [])] },
})

const LOOSE = new Set(['News', 'Developer talk'])

/** One feed, newest first. Several reports about one event become one story with several sources. */
export function toPosts(editions: Edition[], live: LiveItem[], written: Written[] = []): Post[] {
  const done = new Map(written.map((w) => [w.id, w]))
  const posts = editions.flatMap((e) => e.stories.map((s) => fromStory(s, e.date)))
  const by = new Map<string, Report[]>()
  const pictures = new Map(live.map((i) => [key(i.id), pictureOf(i)]))
  const full = (p: Post, w: Written | undefined, at: string): Post => (w?.story ? explained(p, { ...fromStory(w.story, at.slice(0, 10)), at }) : p)
  const later: { p: Post; w: Written; at: string }[] = []
  for (const i of live) {
    const p = fromLive(i), w = p && done.get(p.id)
    if (!p || w?.skip) continue
    if (w?.same) { later.push({ p, w, at: i.at }); continue }
    const home = posts.find((x) => x.sources.some((s) => s.url === i.url) || (LOOSE.has(p.kind) && (LOOSE.has(x.kind) || x.when) && alike(x.headline, p.headline)))
    if (!home) { posts.push(full(p, w, i.at)); by.set(p.id, [{ label: (p.figure as { items: { label: string }[] }).items?.[0]?.label ?? p.kind, at: p.at }]); continue }
    home.also.push(p.id, ...p.also)
    home.sources = [...home.sources, ...p.sources.filter((s) => !home.sources.some((h) => h.url === s.url))].slice(0, 8)
    if (LOOSE.has(home.kind) && LOOSE.has(p.kind)) {
      const seen = by.get(home.id)!, label = (p.figure as { items: { label: string }[] }).items[0]!.label
      if (!seen.some((r) => r.label === label)) { seen.push({ label, at: p.at }); home.figure = reports(seen, false) }
    }
  }
  // Reports the writer matched to another story join it, and bring their breakdown if it has none.
  for (const { p, w, at } of later) {
    const mine = full(p, w, at), home = posts.find((x) => x.id === w.same || x.also.includes(w.same!))
    if (!home) { posts.push(mine); continue }
    const sources = [...home.sources, ...p.sources.filter((s) => !home.sources.some((h) => h.url === s.url))].slice(0, 8)
    const also = [...home.also, p.id, ...p.also]
    if (w.story && !home.when) Object.assign(home, mine, { id: home.id, at: home.at })
    Object.assign(home, { sources, also })
  }
  // A joined story takes the first picture any of its reports has.
  for (const p of posts) { const picture = [p.id, ...p.also].map((id) => pictures.get(id)).find(Boolean); if (picture) p.picture = picture }
  posts.sort((a, b) => b.at.localeCompare(a.at))
  giveStock(posts)
  return posts
}

export const find = (posts: Post[], id: string) => posts.find((p) => p.id === id) ?? posts.find((p) => p.also.includes(id))
