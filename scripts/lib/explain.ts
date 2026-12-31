import type { Detail } from '../../src/content/live.ts'
import { plain } from './feeds.ts'

const shorten = (t: string, max: number) => {
  if (t.length <= max) return t
  const end = t.slice(0, max).search(/[.!?](?=[^.!?]*$)/)
  return end > max * 0.4 ? t.slice(0, end + 1) : `${t.slice(0, max - 1).replace(/\s+\S*$/, '')}…`
}

/** Markdown to plain paragraphs. Stops before attack instructions: readers need the risk, not a recipe. */
export function prose(markdown: string, max = 700): string {
  const before = markdown.split(/^\W*(?:proof of concept|poc\b|steps to reproduce|reproduc\w+|exploit\w*)/im)[0]!
  const text = before.replace(/```[\s\S]*?(```|$)/g, '\n').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .split(/\n\s*\n|\n(?=[-*#] ?)/).map((p) => p.replace(/^\s*#{1,6}\s.*$/gm, '').replace(/^\s*[-*]\s+/, '').replace(/[`*]|__/g, '').replace(/<\/?[a-z][^>]*>/gi, ' ').replace(/\s+/g, ' ').trim())
    .filter((p) => p.length > 25)
  let out = ''
  for (const p of text) { if (out && out.length + p.length > max) break; out += `${out && '\n'}${p}` }
  return shorten(out, max)
}

/** Turns an official severity vector into the steps an attacker needs. */
export function route(vector: string): Detail['route'] {
  const m = Object.fromEntries(vector.split('/').slice(1).map((x) => x.split(':')))
  if (!m.AV || !m.PR) return undefined
  const pick = <T>(o: Record<string, T>, k?: string) => (k ? o[k] : undefined)
  const from = pick({ N: 'Over the internet', A: 'Same network only', L: 'Already on the machine', P: 'Touching the device' }, m.AV)
  const sign = pick({ N: 'Not needed', L: 'Any basic account', H: 'An admin account' }, m.PR)
  if (!from || !sign) return undefined
  const click = m.UI && m.UI !== 'N'
  const hard = m.AC === 'H' || m.AT === 'P'
  const hit = (k: string) => pick({ H: 'Yes', L: 'Partly' }, m[k] ?? m[`V${k}`])
  const steps: NonNullable<Detail['route']> = [
    { label: 'Attacker', note: from, icon: 'globe', ...(m.AV !== 'N' && { good: true }) },
    { label: 'Signing in', note: sign, icon: 'person', ...(m.PR === 'H' && { good: true }) },
    { label: 'Someone’s click', note: click ? 'Needed' : 'Not needed', icon: 'computer', ...(click && { good: true }) },
    { label: 'Special setup', note: hard ? 'Needed' : 'Not needed', icon: 'puzzle', ...(hard && { good: true }) },
  ]
  for (const [k, label, icon] of [['C', 'Read your data', 'database'], ['I', 'Change your data', 'code'], ['A', 'Take it down', 'server']] as const) {
    const note = hit(k)
    if (note) steps.push({ label, note, icon })
  }
  return steps
}

/** A command that shows whether a project uses the package. Odd names get none, since people paste these. */
export function command(ecosystem: string, name: string): string | undefined {
  if (!/^@?[\w][\w./:-]*$/.test(name)) return undefined
  return ({
    npm: `npm ls ${name}`, pip: `pip show ${name}`, go: `go list -m all | grep ${name}`, rust: `cargo tree -i ${name}`, rubygems: `bundle info ${name}`,
    composer: `composer show ${name}`, maven: `mvn dependency:tree -Dincludes=${name}`, nuget: 'dotnet list package --include-transitive',
  } as Record<string, string>)[ecosystem.toLowerCase()]
}

/** Status pages list newest first. Readers want the story in order. */
export function updates(html: string): NonNullable<Detail['updates']> {
  const found = [...html.matchAll(/<small>([\s\S]*?)<\/small>\s*(?:<br\s*\/?>)?\s*<strong>([\s\S]*?)<\/strong>\s*-?\s*([\s\S]*?)<\/p>/gi)]
    .map(([, when, state, text]) => ({ when: plain(when!).replace(/\s+,/g, ','), state: plain(state!), text: shorten(plain(text!, 2000), 300) }))
    .filter((u) => u.when && u.state)
  if (found.length > 10) found.splice(5, found.length - 10) // keep how it ended and how it began
  return found.reverse()
}

/** Reads the start of a page for the short description and the picture it offers to link previews. */
export async function preview(url: string): Promise<{ about: string; image: string } | undefined> {
  try {
    const r = await fetch(url, { headers: { 'user-agent': 'dev-news-reader/0.1', accept: 'text/html' }, signal: AbortSignal.timeout(7_000) })
    if (!r.ok || !r.body) return // busy or refused: not the same as having no picture, so it is asked again next time
    if (!/html/.test(r.headers.get('content-type') ?? '')) return { about: '', image: '' }
    let html = ''
    const text = new TextDecoder()
    for await (const chunk of r.body) { html += text.decode(chunk, { stream: true }); if (html.length > 200_000 || /<\/head>/i.test(html)) break }
    return { about: described(html), image: pictured(html, url) }
  } catch { return }
}
const attr = (tag: string, name: string) => { const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i')); return m?.[1] ?? m?.[2] ?? '' }
/** A picture made for this one page. Logos, icons and pictures that are too small are left out. */
export function pictured(html: string, page: string): string {
  const all = new Map<string, string>()
  for (const tag of html.match(/<meta\s[^>]*>/gi) ?? []) { const k = (attr(tag, 'property') || attr(tag, 'name')).toLowerCase(); if (!all.has(k)) all.set(k, attr(tag, 'content')) }
  const width = Number(all.get('og:image:width') || Infinity), height = Number(all.get('og:image:height') || 0)
  if (width < 480 || height > width) return ''
  for (const k of ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src']) {
    const raw = all.get(k)?.replaceAll('&amp;', '&').trim()
    if (!raw) continue
    try {
      const u = new URL(raw, page)
      if (u.protocol === 'http:') u.protocol = 'https:'
      if (u.protocol !== 'https:' || u.href.length > 600 || /\.(svg|gif|ico)$/i.test(u.pathname) || /logo|favicon|avatar|placeholder|default|icon-?\d|apple-touch/i.test(u.pathname)) continue
      return u.href
    } catch { /* not an address */ }
  }
  return ''
}
/** The same picture on several stories is the site's own banner, and says nothing about any of them. */
export function dropRepeats(items: { image?: string }[]) {
  const n = new Map<string, number>()
  for (const { image } of items) if (image) n.set(image, (n.get(image) ?? 0) + 1)
  for (const i of items) if (i.image && n.get(i.image)! > 2) i.image = ''
}
export function described(html: string): string {
  for (const tag of html.match(/<meta\s[^>]*>/gi) ?? []) {
    if (!/(?:name|property)\s*=\s*["']?(?:og:)?description["'\s>]/i.test(tag)) continue
    const m = tag.match(/content\s*=\s*(?:"([^"]*)"|'([^']*)')/i)
    const t = plain(plain(m?.[1] ?? m?.[2] ?? '', 1000), 1000)
    if (t.length > 30) return shorten(t, 180)
  }
  return ''
}
