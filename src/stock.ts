import { topicOf, type Topic } from './art.ts'
import type { Post } from './post.ts'

/** Free photos (CC0, see src/stock/SOURCES.md) for stories whose source has no picture of its own. */
export const STOCK: Record<Topic, string[]> = {
  outage: ['cable-ends', 'blue-racks', 'patch-panel', 'orange-cables', 'racks', 'dark-cables', 'cable-wall'],
  flaw: ['red-code', 'old-circuit', 'functions', 'green-board', 'blurred-code', 'chips', 'bright-code', 'close-circuit'],
  malware: ['dark-laptop', 'blurred-code', 'padlocks', 'blue-keys', 'red-code'],
  breach: ['padlocks', 'dark-laptop', 'blue-racks', 'blue-keys', 'dark-cables'],
  release: ['rocket', 'functions', 'black-keys', 'bright-code', 'blue-keys'],
  ai: ['blue-racks', 'chips', 'close-circuit', 'bright-code', 'green-board'],
  research: ['chips', 'plug', 'close-circuit', 'functions', 'old-circuit'],
  news: ['black-keys', 'plug', 'blue-keys', 'racks', 'functions'],
}

const sum = (id: string) => { let h = 7; for (const c of id) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return h }

/** Gives every story a photo that fits its topic, and never one of the last three used. The id decides, so a story mostly keeps its photo between refreshes. */
export function giveStock(newestFirst: Post[]) {
  const last: string[] = []
  for (const p of newestFirst.toReversed()) {
    const pool = STOCK[topicOf(p)].filter((name) => !last.includes(name))
    p.stock = pool[sum(p.id) % pool.length]!
    if (!p.picture && last.push(p.stock) > 3) last.shift()
  }
}
