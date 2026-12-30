import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { figure, type Edition } from '../src/content/schema.ts'
import type { LiveItem } from '../src/content/live.ts'
import { find, fromLive, toPosts, type Post } from '../src/post.ts'
import { alike } from '../src/related.ts'
import { key } from '../src/key.ts'
import { page } from '../scripts/lib/share.ts'

const edition = JSON.parse(readFileSync(new URL('./data/sample-edition.json', import.meta.url), 'utf8')) as Edition
const item = (o: Partial<LiveItem>): LiveItem => ({ id: 'https://a.dev/1', kind: 'News', icon: 'citrix', title: 'Citrix discloses breach', source: 'BleepingComputer', official: false, url: 'https://a.dev/1', at: '2026-12-29T10:00:00.000Z', about: 'Citrix said attackers took data.', ...o })
const kinds: Partial<LiveItem>[] = [
  {}, { kind: 'Discussion', text: '300 points on Hacker News.', source: 'Hacker News' }, { kind: 'Announcement', official: true, source: 'Go', about: undefined, text: 'Go 1.28 is out.' },
  { kind: 'Outage', official: true, source: 'GitHub status', about: undefined, text: 'Pages were slow.', detail: { updates: [{ when: 'Dec 22, 16:30 UTC', state: 'Investigating', text: 'Looking.' }, { when: 'Dec 22, 16:43 UTC', state: 'Resolved', text: 'Fixed.' }] } },
  { kind: 'Outage', official: true, source: 'GitHub status', about: undefined, text: 'Pages are slow.', ongoing: true },
  { kind: 'Malware', official: true, source: 'GitHub advisories', about: undefined, text: 'a, b.', detail: { text: 'Bad packages. More.', flaws: [{ title: 'a', url: 'https://g.dev/a' }], todo: ['x', 'y'] } },
  { kind: 'Vulnerability', official: true, source: 'GitHub advisories', about: undefined, text: 'Bypass.', affected: 'node-forge (npm)', fixed: '1.4.5 or newer', detail: { versions: [{ name: 'node-forge', affected: '< 1.4.5', fixed: '1.4.5' }] } },
  { kind: 'Vulnerability', official: true, source: 'CISA', about: undefined, text: 'Bypass.', affected: 'SMA1000, CVE-2026-152654', dayOnly: true, detail: { text: 'Bypass in full.', due: '2026-12-31', todo: ['Update.'] } },
]
test.each(kinds)('every kind of story gets the same full card: %o', (o) => {
  const p = fromLive(item(o))!
  for (const k of ['headline', 'summary', 'affected', 'affectsYou', 'action', 'trust'] as const) expect(p[k], k).toBeTruthy()
  expect(figure.safeParse(p.figure).error).toBeUndefined()
  expect(p.sources.length).toBeGreaterThan(0)
})
test('says plainly when a report is not confirmed or a fix is missing', () => {
  expect(fromLive(item({}))!.trust).toContain('haven’t confirmed')
  expect(fromLive(item({ ...kinds[6], fixed: 'No fix listed yet' }))!.action).toContain('No fix is listed yet')
})
test('a bare title is not a story', () => { expect(fromLive(item({ kind: 'Discussion', about: '' }))).toBeUndefined() })
test('written and automatic stories share one feed, newest first', () => {
  const posts = toPosts([edition], [item({ at: '2026-12-30T00:00:00.000Z', title: 'Something unrelated entirely' })])
  expect(posts).toHaveLength(edition.stories.length + 1)
  expect(posts.map((p) => p.at)).toEqual([...posts.map((p) => p.at)].sort().reverse())
})
test('reports about one event join, and every old link still finds it', () => {
  const b = item({ id: 'b', url: 'https://b.dev/2', title: 'Blackboard confirms breach behind global LMS outage' }), c = item({ id: 'c', url: 'https://c.dev/3', title: 'Global Blackboard LMS outage explained' })
  const posts = toPosts([], [b, c])
  expect(posts).toHaveLength(1)
  expect(posts[0]!.sources).toHaveLength(2)
  expect((find(posts, key('c')) as Post).id).toBe(key('b'))
})
test('does not join different companies or topics', () => {
  expect(alike('Citrix discloses breach, urges customers to rotate credentials', 'Mistral AI discloses breach, asks users to rotate credentials')).toBe(false)
  expect(alike('Anthropic: The Terrible, Horrible, No Good, Bad Company', 'Anthropic\'s "shadow company" of AI agents')).toBe(false)
  expect(alike('Windows 3.1 source code leaked', 'Windows 3.1 source code from OS/2 leaked')).toBe(true)
})
test('links are stable, safe names', () => {
  expect(key('https://a.dev/1')).toBe(key('https://a.dev/1'))
  expect(new Set(Array.from({ length: 5000 }, (_, i) => key(`https://a.dev/${i}`))).size).toBe(5000)
  expect(key('<script>')).toMatch(/^n[a-z0-9]+$/)
})
test('a share page cannot be broken by a headline', () => {
  const html = page({ id: 'n1', headline: '"><script>alert(1)</script>', summary: "it's & <b>" }, 'https://x.dev/')
  expect(html).not.toContain('<script>alert'); expect(html).toContain('og:image')
  expect(() => page({ id: '../x', headline: 'a', summary: 'b' })).toThrow('Unsafe')
})

test('a bare link is not a summary', () => {
  const i = { id: 'l', kind: 'News', icon: 'claude', title: 'A title', source: 'B', official: false, url: 'https://a.dev/9', at: '2026-12-29T10:00:00.000Z' } as const
  expect(fromLive({ ...i, about: 'Link to: https://a.dev/feed/update/123/' })).toBeUndefined()
  expect(fromLive({ ...i, about: 'Something happened.' })?.summary).toBe('Something happened.')
})
