import { z } from 'zod'
import { ICON_IDS } from '../icons/ids.ts'

const line = z.string().min(1)
const link = z.object({ title: line.max(120), url: z.url({ protocol: /^https$/ }) })

/** Whatever the source lets us explain. Every part is optional, because sources differ. */
export const detail = z.object({
  text: z.string().max(900).optional(),
  credit: line.optional(),
  /** Read from the official severity score: how an attack like this works in general. */
  route: z.array(z.object({ label: line, note: line, icon: z.enum(ICON_IDS), good: z.boolean().optional() })).min(2).max(8).optional(),
  due: z.iso.date().optional(),
  score: z.number().min(0).max(10).optional(),
  flaws: z.array(link).max(12).optional(),
  weakness: z.array(line).max(4).optional(),
  versions: z.array(z.object({ name: line, affected: line, fixed: line })).max(8).optional(),
  check: line.max(200).optional(),
  updates: z.array(z.object({ when: line, state: line, text: z.string().max(320) })).max(10).optional(),
  todo: z.array(line.max(400)).max(4).optional(),
  links: z.array(link).max(6).optional(),
})

/** One automatic card. Everything on it comes straight from the source; nobody has rewritten it. */
export const liveItem = z.object({
  id: z.string().min(1),
  kind: z.enum(['Vulnerability', 'Malware', 'Outage', 'Announcement', 'News', 'Discussion']),
  icon: z.enum(ICON_IDS),
  title: z.string().min(1).max(160),
  source: z.string().min(1),
  official: z.boolean(),
  url: z.url({ protocol: /^https$/ }),
  at: z.iso.datetime(),
  dayOnly: z.boolean().optional(),
  text: z.string().max(260).optional(),
  /** A page's own short description of itself, the one it offers for link previews. Empty means we looked and found none. */
  about: z.string().max(200).optional(),
  /** The picture a page offers for link previews. Empty means we looked and found none worth showing. */
  image: z.union([z.literal(''), z.url({ protocol: /^https$/ }).max(600)]).optional(),
  affected: z.string().max(90).optional(),
  fixed: z.string().max(60).optional(),
  urgent: z.boolean().optional(),
  ongoing: z.boolean().optional(),
  detail: detail.optional(),
})
export const live = z.object({ updated: z.iso.datetime(), items: z.array(liveItem) })
export type Detail = z.infer<typeof detail>
export type LiveItem = z.infer<typeof liveItem>
export type Live = z.infer<typeof live>
