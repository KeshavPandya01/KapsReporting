import { expect, test } from 'vitest'
import { brief, spoken } from '../src/brief.ts'
import type { LiveItem } from '../src/content/live.ts'
import { key } from '../src/key.ts'
import type { Post } from '../src/post.ts'

const now = Date.parse('2026-12-31T06:00:00.000Z')
const names = ['Apple', 'Brick', 'Candle', 'Domino', 'Engine', 'Falcon', 'Garden', 'Hammer', 'Island', 'Jungle']
let n = 0
const post = (o: Partial<Post> = {}): Post => { const id = `p${n++}`; return ({ id, also: [], at: '2026-12-31T03:00:00.000Z', kind: 'News', urgency: 'know', icons: ['code'], headline: `${names[n % 10]}${n} ${names[(n * 3) % 10]}${n}x`, sources: [{ title: 'a', url: 'https://a.dev/1' }], ...o }) as Post }
const ids = (l: Post[]) => l.map((p) => p.id)

test('something broken right now comes first, then what needs action', () => {
  const talk = post({ kind: 'Developer talk' }), flaw = post({ kind: 'Vulnerability', urgency: 'act-now' }), down = post({ kind: 'Outage', urgency: 'act-now', ongoing: true, icons: ['github'] }), over = post({ kind: 'Outage' })
  expect(ids(brief([talk, over, flaw, down], [], now))).toEqual(ids([down, flaw, over, talk]))
})
test('one busy subject cannot fill the list', () => {
  const flaws = Array.from({ length: 6 }, () => post({ kind: 'Vulnerability', urgency: 'act-now' })), breaches = Array.from({ length: 4 }, () => post({ kind: 'Breach', urgency: 'act-now' }))
  const rest = [post({ kind: 'Release' }), post({ kind: 'Research' })]
  const got = brief([...flaws, ...breaches, ...rest], [], now)
  expect(got).toHaveLength(5)
  expect(got.filter((p) => /Vuln|Breach/.test(p.kind))).toHaveLength(3)
  expect(got).toEqual(expect.arrayContaining(rest))
})
test('two reports of one event count once', () => {
  const a = post({ headline: 'Apache Software Foundation breached through Syncope demo' }), b = post({ headline: 'Syncope demo let hackers into Apache Software Foundation' })
  expect(brief([a, b], [], now)).toHaveLength(1)
})
test('uses the last 24 hours, and older news only to fill a quiet day', () => {
  const old = post({ kind: 'Breach', urgency: 'act-now', at: '2026-12-29T12:00:00.000Z' }), ancient = post({ kind: 'Breach', at: '2026-12-25T12:00:00.000Z' })
  const kinds = ['News', 'Release', 'Research', 'Policy', 'Outage'], fresh = kinds.map((kind) => post({ kind }))
  expect(brief([old, ...fresh], [], now)).not.toContain(old)
  expect(brief([old, ancient, fresh[0]!], [], now)).toEqual([old, fresh[0]])
})
test('reach counts: a widely used name, a severe score, and what developers are talking about', () => {
  const item = (id: string, o: Partial<LiveItem>) => ({ id, ...o }) as LiveItem
  const plain = post({ kind: 'Vulnerability' }), wide = post({ kind: 'Vulnerability', icons: ['linux'] })
  expect(brief([plain, wide], [], now)[0]).toBe(wide)
  const severe = post({ id: key('s'), kind: 'Vulnerability' })
  expect(brief([plain, severe], [item('s', { detail: { score: 9.8 } })], now)[0]).toBe(severe)
  const talked = post({ also: [key('h')] })
  expect(brief([post(), talked], [item('h', { text: '836 points on Hacker News.' })], now)[0]).toBe(talked)
})
test('no news gives an empty list', () => expect(brief([], [], now)).toEqual([]))
test('the voice skips codes and says when to act', () => {
  expect(spoken(post({ headline: 'SGLang: weights can be copied (CVE-2026-15978)', urgency: 'act-now' }), 0)).toBe('First: SGLang: weights can be copied. Act on this one now.')
  expect(spoken(post({ headline: 'GitHub is slow', ongoing: true, urgency: 'act-now' }), 1)).toBe('Second: GitHub is slow. This is still going on.')
})
