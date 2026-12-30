import type { Post } from './post.ts'

type Known = Pick<Post, 'id' | 'also'>
const NAME = 'seen-stories'
const KEEP = 2_000 // stories leave the feed after 7 days, so this is far more than it needs
let seen = new Set<string>()
try { const x = JSON.parse(localStorage.getItem(NAME) ?? '[]'); if (Array.isArray(x)) seen = new Set(x) } catch { /* no storage: remembered until the page closes */ }

/** A story counts as seen under any of its reports, so a later report about the same event doesn't bring it back. */
export const isSeen = (p: Known) => [p.id, ...p.also].some((id) => seen.has(id))
export const unseen = <T extends Known>(posts: T[]) => posts.filter((p) => !isSeen(p))

/** Remembered on this device only. */
export function markSeen(p: Known) {
  const ids = [p.id, ...p.also]
  if (ids.every((id) => seen.has(id))) return
  seen = new Set([...seen, ...ids].slice(-KEEP))
  try { localStorage.setItem(NAME, JSON.stringify([...seen])) } catch { /* private window or full */ }
}
