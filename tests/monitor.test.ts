import { expect, test } from 'vitest'
import { problems, type Refresh } from '../src/monitor/health.ts'
import { lines } from '../scripts/lib/history.ts'
import { seal, unseal } from '../src/monitor/lock.ts'
import { address } from '../src/count.ts'

const now = Date.parse('2026-12-30T12:00:00Z')
const r = (more: Partial<Refresh> = {}): Refresh => ({ at: '2026-12-30T11:00:00Z', by: 'schedule', stories: 180, sources: 34, failed: [], ...more })
const fresh = '2026-12-30T11:00:00Z'

test('says nothing when all is well', () => { expect(problems([r(), r(), r()], fresh, 0, now)).toEqual([]) })
test('notices old news, failed refreshes and a stopped writer', () => {
  expect(problems([r()], '2026-12-30T06:30:00Z', 0, now)[0]!.what).toContain('5 hours old')
  expect(problems([r()], undefined, 0, now)[0]!.what).toContain('could not be read')
  expect(problems([r()], fresh, 2, now)[0]!.what).toContain('2 refreshes failed')
  expect(problems([r(), r({ stopped: 'limit reached', tokens: 5 })], fresh, 0, now)[0]!.what).toContain('limit reached')
  expect(problems([r({ tokens: 9 }), r({ stopped: 'limit reached', tokens: 5 })], fresh, 0, now)).toEqual([])
})
test('a source is broken only after three misses in a row', () => {
  const bad = r({ failed: ['Python: HTTP 500'] })
  expect(problems([bad, bad, r()], fresh, 0, now)).toEqual([])
  expect(problems([bad, bad, bad], fresh, 0, now)[0]!.what).toContain('Python')
})
test('counting sends the screen, never anything about the person', () => {
  const u = new URL(address('kaps', { path: '/story/abc', title: 'A & B' }, 'https://x.dev/', '360,640,3'))
  expect(u.origin + u.pathname).toBe('https://kaps.goatcounter.com/count')
  expect([...u.searchParams.keys()].sort()).toEqual(['p', 'r', 'rnd', 's', 't'])
  expect(u.searchParams.get('t')).toBe('A & B')
  expect(new URL(address('kaps', { path: 'save', event: true }, '', '1,1,1')).searchParams.get('e')).toBe('true')
})

test('a missing or broken history counts as empty', () => {
  for (const t of [undefined, '', '{}', '<html>', '{"refreshes":5}']) expect(lines(t)).toEqual([])
  expect(lines(JSON.stringify({ refreshes: [r()] }))).toHaveLength(1)
})

test('the locked history opens only with its password', async () => {
  const word = crypto.randomUUID(), box = await seal('{"refreshes":[]}', word)
  expect(JSON.stringify(box)).not.toContain('refreshes')
  expect(await unseal(box, word)).toBe('{"refreshes":[]}')
  expect(await unseal(box, `${word}x`)).toBeUndefined()
  expect(await unseal({ ...box, data: 'AAAA' }, word)).toBeUndefined()
})
