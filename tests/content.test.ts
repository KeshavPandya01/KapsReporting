import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { edition, type Edition } from '../src/content/schema.ts'
import { closing } from '../src/Feed.tsx'

const good = JSON.parse(readFileSync(new URL('../public/content/2026-12-29.json', import.meta.url), 'utf8')) as Edition
const broken = (change: (e: any) => void) => { const e = structuredClone(good); change(e); return edition.safeParse(e).success }

test('the sample edition is valid and uses every diagram type', () => {
  expect(edition.safeParse(good).error).toBeUndefined()
  expect(new Set(good.stories.map((s) => s.figure.type))).toEqual(new Set(['path', 'tree', 'bars', 'lanes', 'diff']))
})
test.each<[string, (e: any) => void]>([
  ['an unknown logo', (e) => { e.stories[0].icons = ['cobol'] }],
  ['a story that does not say what was affected', (e) => { delete e.stories[0].affected }],
  ['a story that does not say when', (e) => { e.stories[0].when = ' ' }],
  ['a story without a source', (e) => { e.stories[0].sources = [] }],
  ['an unsafe source link', (e) => { e.stories[0].sources[0].url = 'javascript:alert(1)' }],
  ['two stories with the same id', (e) => { e.stories[1].id = e.stories[0].id }],
  ['an id that clashes with the feed address', (e) => { e.stories[0].id = 'today' }],
  ['a bar that ends before it starts', (e) => { e.stories[2].figure.items[0].to = 0 }],
  ['a table row with a missing cell', (e) => { e.stories[1].check.table.rows[0].pop() }],
  ['a date that does not exist', (e) => { e.date = '2026-02-30' }],
])('refuses %s', (_, change) => { expect(broken(change)).toBe(false) })

test('the closing line counts urgent stories', () => {
  const [a] = good.stories
  expect(closing(good.stories)).toBe('Five stories. One needs you to act now.')
  expect(closing([{ ...a!, urgency: 'know' }])).toBe('One story. Nothing needs you to act today.')
})
