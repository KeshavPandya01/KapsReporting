import { z } from 'zod'
import { ICON_IDS } from '../icons/ids.ts'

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
  affected: z.string().max(90).optional(),
  fixed: z.string().max(60).optional(),
  urgent: z.boolean().optional(),
})
export const live = z.object({ updated: z.iso.datetime(), items: z.array(liveItem) })
export type LiveItem = z.infer<typeof liveItem>
export type Live = z.infer<typeof live>
