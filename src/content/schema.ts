import { z } from 'zod'
import { ICON_IDS } from '../icons/ids.ts'

const text = z.string().trim().min(1)
const icon = z.enum(ICON_IDS)
const caption = text

/** Diagrams are data. Adding a day's news should never need new drawing code. */
export const figure = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('path'), caption,
    items: z.array(z.object({ label: text, note: text, icon, held: z.boolean().optional() })).min(2).max(9),
  }),
  z.object({
    type: z.literal('tree'), caption,
    items: z.array(z.object({ label: text, icon: icon.optional(), bad: text.optional() })).min(2).max(7),
  }),
  z.object({
    type: z.literal('bars'), caption, start: text, unit: text, end: text,
    items: z.array(z.object({
      label: text, note: text, icon: icon.optional(), bad: z.boolean().optional(),
      from: z.number().min(0).max(100), to: z.number().min(0).max(100),
    }).refine((b) => b.from < b.to, 'a bar must end after it starts')).min(1).max(5),
  }),
  z.object({
    type: z.literal('lanes'), caption, slots: z.number().int().min(2).max(24),
    groups: z.array(z.object({ label: text, lanes: z.array(z.array(z.number().int().min(0))).min(1).max(6) })).min(1).max(3),
  }),
  z.object({
    type: z.literal('diff'), caption,
    lines: z.array(z.object({ sign: z.enum(['-', '+', ' ']), text })).min(1).max(12),
  }),
])

export const story = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{2,60}$/).refine((id) => id !== 'today', '"today" is the address of the feed'),
  kind: z.enum(['Breach', 'Vulnerability', 'Outage', 'Language update', 'AI launch', 'Tool update', 'Privacy', 'Release', 'Research', 'Policy', 'News']),
  urgency: z.enum(['act-now', 'plan', 'know']),
  icons: z.array(icon).min(1).max(3),
  /** Says what happened and names who or what it happened to. */
  headline: text.max(70),
  summary: text.max(180),
  affected: text.max(42),
  when: text.max(32),
  /** When it became news. Puts the story in its place in the feed. */
  at: z.iso.datetime().optional(),
  affectsYou: text,
  action: text,
  trust: text,
  figure,
  steps: z.array(z.object({
    title: text, body: text, note: text.optional(), next: z.object({ label: text, body: text }).optional(),
  })).min(1),
  check: z.object({
    code: text.optional(),
    table: z.object({ head: z.array(text), rows: z.array(z.array(text)) })
      .refine((t) => t.rows.every((r) => r.length === t.head.length), 'every row needs one cell per column').optional(),
    list: z.array(text).min(1),
  }),
  timeline: z.object({ note: text.optional(), items: z.array(z.object({ when: text, what: text })).min(1) }),
  unclear: z.array(text),
  sources: z.array(z.object({ title: text, url: z.url({ protocol: /^https$/ }) })).min(1),
})

export const edition = z.object({
  date: z.iso.date(),
  sample: z.boolean().optional(),
  stories: z.array(story).min(1).max(15)
    .refine((s) => new Set(s.map((x) => x.id)).size === s.length, 'story ids must be different'),
})

/** What the automatic writer decided about a report: a full story, or a reason there is none.
 * `same` is the id of another story about the same event; an empty string means we looked and found none. */
export const written = z.object({ items: z.array(z.object({ id: z.string().min(1), at: z.iso.datetime(), story: story.optional(), skip: z.boolean().optional(), same: z.string().optional(), tries: z.number().int().optional() })) })

export type Written = z.infer<typeof written>['items'][number]
export type Figure = z.infer<typeof figure>
export type Story = z.infer<typeof story>
export type Edition = z.infer<typeof edition>
