import { useSyncExternalStore } from 'react'
import type { Post } from './post.ts'

const NAME = 'saved-stories'
const read = (): Post[] => { try { const x = JSON.parse(localStorage.getItem(NAME) ?? '[]'); return Array.isArray(x) ? x : [] } catch { return [] } }
let list = read()
const watchers = new Set<() => void>()
const tell = () => watchers.forEach((w) => w())
addEventListener('storage', (e) => { if (e.key === NAME) { list = read(); tell() } })

/** Keeps the whole story on this device, so it can still be read after it leaves the feed, or offline. */
export function toggle(p: Post) {
  list = list.some((x) => x.id === p.id) ? list.filter((x) => x.id !== p.id) : [p, ...list]
  try { localStorage.setItem(NAME, JSON.stringify(list)) } catch { /* private window or full: kept until the page closes */ }
  tell()
}
export const useSaved = () => useSyncExternalStore((w) => { watchers.add(w); return () => watchers.delete(w) }, () => list)
