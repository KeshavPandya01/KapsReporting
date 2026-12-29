import type { Post } from './post.ts'

const flat = (t: string) => t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')

/** Every word must appear somewhere. Stories with the words in the headline come first, otherwise newest first. */
export function search(posts: Post[], query: string): Post[] {
  const words = flat(query).split(/\s+/).filter(Boolean)
  if (!words.length) return posts
  const hits = posts.flatMap((p) => {
    const title = flat(p.headline)
    const all = flat([p.headline, p.summary, p.affected, p.kind, p.action, p.trust, ...p.icons, ...p.sources.map((s) => s.title), ...(p.flaws ?? []).map((f) => f.title)].join(' '))
    return words.every((w) => all.includes(w)) ? [{ p, top: words.every((w) => title.includes(w)) }] : []
  })
  return [...hits.filter((h) => h.top), ...hits.filter((h) => !h.top)].map((h) => h.p)
}
