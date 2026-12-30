import type { Post } from './post.ts'

/** What a story is about. Each topic has one colour family (styles.css) and one kind of drawing. */
export type Topic = 'flaw' | 'malware' | 'breach' | 'outage' | 'release' | 'ai' | 'research' | 'news'

const KINDS: Record<string, Topic> = {
  Vulnerability: 'flaw', Malware: 'malware', Breach: 'breach', Privacy: 'breach', Outage: 'outage',
  Release: 'release', 'Tool update': 'release', 'Language update': 'release', 'AI launch': 'ai', Research: 'research',
}
export const soundsLikeSecurity = (headline: string) => /breach|hack|vulnerab|exploit|malware|attack|security flaw|zero-day|ransomware/i.test(headline)
export const soundsLikeAI = (headline: string) => /\b(ai|llms?|gpt\S*|openai|claude|anthropic|gemini|deepseek|mistral|models?)\b/i.test(headline)

export function topicOf({ kind, headline }: Pick<Post, 'kind' | 'headline'>): Topic {
  if (KINDS[kind] && kind !== 'Research') return KINDS[kind]
  if (soundsLikeSecurity(headline)) return 'breach'
  if (soundsLikeAI(headline)) return 'ai'
  return KINDS[kind] ?? 'news'
}

/** The same story always gets the same drawing. */
function dice(seed: string) {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9 | 0
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296
  }
}

export type Shape = { d: string; tone: 'low' | 'mid' | 'lit'; line?: number }
export const WIDE = { w: 360, h: 240 }, SMALL = { w: 84, h: 84 }

const n = (x: number) => Math.round(x * 10) / 10
const box = (x: number, y: number, w: number, h: number, r: number) =>
  `M${n(x + r)} ${n(y)}h${n(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${n(h - 2 * r)}a${r} ${r} 0 0 1-${r} ${r}h-${n(w - 2 * r)}a${r} ${r} 0 0 1-${r}-${r}v-${n(h - 2 * r)}a${r} ${r} 0 0 1 ${r}-${r}z`
const dot = (x: number, y: number, r: number) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0-${n(2 * r)} 0z`

/**
 * Draws a cover's background. Each drawing says what kind of news it is, and leaves the middle free for the logo.
 * flaw: a wall with a brick missing. malware: packages, with one group infected. breach: rings around something, broken open.
 * outage: uptime bars that drop, then return. release: steps up. ai: a field of dots. research: contour lines. news: lines of print.
 */
export function art(topic: Topic, seed: string, size: { w: number; h: number }): Shape[] {
  const { w, h } = size, small = w === SMALL.w, r = dice(seed), cx = w / 2, cy = h / 2
  const keep = small ? 24 : 58
  const out = { low: '', mid: '', lit: '' }
  const clear = (x: number, y: number, half = 0) => Math.hypot(x - cx, y - cy) > keep + half
  const flat = (): Shape[] => (['low', 'mid', 'lit'] as const).filter((t) => out[t]).map((t) => ({ d: out[t], tone: t }))

  if (topic === 'flaw') {
    const bh = small ? 14 : 24, bw = bh * 2.1, gap = small ? 2 : 3
    const free: [number, number][] = []
    for (let y = 0, row = 0; y < h; y += bh, row++) for (let x = row % 2 ? -bw / 2 : 0; x < w; x += bw) {
      if (!clear(x + bw / 2, y + bh / 2, bh / 3)) continue
      free.push([x, y])
    }
    const inside = free.filter(([x, y]) => x > 2 && x + bw < w - 2 && y > h * .1 && y < h * .72)
    const hole = (inside.length ? inside : free)[Math.floor(r() * (inside.length || free.length))]!
    for (const [x, y] of free) {
      const p = r()
      if (x === hole[0] && y === hole[1]) out.lit += box(x + gap / 2, y + gap / 2, bw - gap, bh - gap, small ? 2 : 3)
      else out[p > .62 ? 'mid' : 'low'] += box(x + gap / 2, y + gap / 2, bw - gap, bh - gap, small ? 2 : 3)
    }
    return flat()
  }
  if (topic === 'malware') {
    const c = small ? 14 : 30, side = r() > .5 ? 1 : -1
    const px = cx + side * w * (.33 + r() * .08), py = h * (.25 + r() * .3), reach = small ? 17 : 52
    for (let y = 0; y < h; y += c) for (let x = 0; x < w; x += c) {
      const mx = x + c / 2, my = y + c / 2
      if (!clear(mx, my, c / 4)) continue
      const near = Math.hypot(mx - px, my - py) / reach, p = r()
      if (near < 1 && p > near * .75) out.lit += box(x + 2, y + 2, c - 4, c - 4, small ? 2 : 5)
      else if (p > .3) out[p > .7 ? 'mid' : 'low'] += box(x + 2, y + 2, c - 4, c - 4, small ? 2 : 5)
    }
    // on a small cover the group can miss every free package, so the nearest one is infected
    if (!out.lit) out.lit = box((side > 0 ? w - c : 0) + 2, 2, c - 4, c - 4, 2)
    return flat()
  }
  if (topic === 'breach') {
    const step = small ? 9 : 21, at = (r() > .5 ? -.24 : -.76) * Math.PI + (r() - .5) * .5, shapes: Shape[] = []
    for (let i = 0, a = keep + step * .5; a < Math.hypot(cx, cy) + step; a += step, i++) {
      const open = .24 + i * .035, p = (t: number) => `${n(cx + a * Math.cos(t))} ${n(cy + a * Math.sin(t))}`
      shapes.push({ d: `M${p(at + open)}A${n(a)} ${n(a)} 0 1 1 ${p(at - open)}`, tone: i % 2 ? 'low' : 'mid', line: small ? 4 : 9 })
      const drift = (r() - .5) * open * .9
      out.lit += dot(cx + a * Math.cos(at + drift), cy + a * Math.sin(at + drift), (small ? 2.4 : 5.5) * (1 - i * .06))
    }
    return [...shapes, { d: out.lit, tone: 'lit' }]
  }
  if (topic === 'outage') {
    const c = small ? 7 : 12, gone = keep + (small ? -2 : 4)
    for (let x = c / 2; x < w; x += c) {
      const far = Math.abs(x - cx), down = far < gone
      const tall = down ? .05 : .42 + r() * .5 - (far < gone + c * 1.5 ? .12 : 0)
      out[down ? 'lit' : r() > .5 ? 'mid' : 'low'] += box(x - c / 2 + 1.5, h - h * tall, c - 3, h * tall + 8, small ? 1.5 : 2.5)
    }
    return flat()
  }
  if (topic === 'release') {
    const cols = small ? 6 : 9, c = w / cols, lift = .82 + r() * .1
    for (let i = 0; i < cols; i++) {
      const tall = i === cols - 1 ? lift : .07 + (lift - .12) * (i / (cols - 1)) ** 2.4 + r() * .03
      const top = h - h * tall, bottom = Math.abs((i + .5) * c - cx) < keep + c * .3
      out[i === cols - 1 ? 'lit' : bottom || i < cols / 2 ? 'low' : 'mid'] += box(i * c + 2, top, c - 4, h * tall + 12, small ? 2.5 : 5)
    }
    return flat()
  }
  if (topic === 'ai') {
    const c = small ? 9 : 17, a = r() * 6, b = r() * 6, tilt = .25 + r() * .3
    const dots: [number, number, number][] = []
    for (let y = c / 2; y < h; y += c) for (let x = c / 2; x < w; x += c) {
      if (clear(x, y, c / 2)) dots.push([x, y, (Math.sin(x / c * .52 + a) + Math.cos(y / c * .7 + x / c * tilt + b)) / 2])
    }
    // the crest of the wave lights up, measured where even a narrow cover shows it, and above the label
    const crest = Math.max(...dots.filter(([x, y]) => Math.abs(x - cx) < h * .42 && y < h * .7).map((d) => d[2]))
    for (const [x, y, wave] of dots) {
      out[wave > crest - .14 && wave <= crest && y < h * .7 ? 'lit' : wave > -.1 ? 'mid' : 'low'] += dot(x, y, c * (.1 + (wave + 1) * .16))
    }
    return flat()
  }
  if (topic === 'research') {
    const gap = small ? 9 : 17, a = r() * 6, b = r() * 6, shapes: Shape[] = [], rows = Math.ceil(h / gap) + 4, chosen = 3 + Math.floor(r() * (rows / 3 - 1))
    for (let i = -2; i < rows; i++) {
      const line = (x: number) => i * gap + (small ? 5 : 15) * Math.sin(x / w * 5 + a + i * .16) + (small ? 2 : 7) * Math.sin(x / w * 11 + b)
      const side = line(cx) < cy ? -1 : 1 // a whole line passes above the logo or below it
      let d = ''
      for (let x = -6; x <= w + 6; x += 6) {
        // the lines part around the logo, like water around a stone
        const dx = (x - cx) / keep, far = Math.max(0, side * (line(x) - cy)), y = line(x) + side * keep * Math.exp(-dx * dx * 1.1 - far / (keep * 1.2))
        d += `${d ? 'L' : 'M'}${n(x)} ${n(y)}`
      }
      shapes.push({ d, tone: i === chosen ? 'lit' : i % 3 ? 'low' : 'mid', line: i === chosen ? (small ? 2.4 : 4) : small ? 1.8 : 3 })
    }
    return shapes
  }
  const lh = small ? 9 : 19, thick = small ? 4 : 8, lines = Math.floor(h / lh), mark = 1 + Math.floor(r() * 3)
  for (let i = 0; i < lines; i++) {
    const y = i * lh + (h - lines * lh + lh - thick) / 2, my = y + thick / 2 - cy
    const half = Math.abs(my) < keep ? Math.sqrt(keep * keep - my * my) + (small ? 3 : 8) : 0
    const parts: [number, number][] = half ? [[8, cx - half], [cx + half, w - 8]] : [[8, w - 8]]
    parts.forEach(([from, to], k) => {
      const last = k === parts.length - 1, bright = i === mark && last
      const end = last && !bright ? to - r() * (to - from) * .35 : to
      if (end - from < thick * 1.5 && !bright) return
      out[bright ? 'lit' : r() > .5 ? 'mid' : 'low'] += box(from, y, end - from, thick, thick / 2)
    })
  }
  return flat()
}
