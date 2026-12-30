import { afterEach, expect, test, vi } from 'vitest'
import { traffic } from '../scripts/lib/traffic.ts'
import { problems, rows, type Refresh, type Run } from '../src/monitor/health.ts'
import { lines } from '../scripts/lib/history.ts'
import { seal, unseal } from '../src/monitor/lock.ts'
import { address, owed } from '../src/count.ts'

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
  for (const t of [undefined, '', '{}', '<html>', '{"refreshes":5}']) expect(lines(t)).toEqual({ refreshes: [] })
  expect(lines(JSON.stringify({ refreshes: [r()] })).refreshes).toHaveLength(1)
  // the reason visits could not be read must survive the next step
  expect(lines(JSON.stringify({ refreshes: [], traffic: { at: '', days: [], problem: 'no key' } })).traffic?.problem).toBe('no key')
})

test('the locked history opens only with its password', async () => {
  const word = crypto.randomUUID(), box = await seal('{"refreshes":[]}', word)
  expect(JSON.stringify(box)).not.toContain('refreshes')
  expect(await unseal(box, word)).toBe('{"refreshes":[]}')
  expect(await unseal(box, `${word}x`)).toBeUndefined()
  expect(await unseal({ ...box, data: 'AAAA' }, word)).toBeUndefined()
})

test('each GitHub run is shown beside what it produced', () => {
  const run = (id: number, at: string, conclusion: string | null = 'success'): Run => ({ id, run_number: id, event: 'schedule', status: conclusion ? 'completed' : 'in_progress', conclusion, created_at: at, html_url: 'https://github.com/x' })
  const list = [r({ at: '2026-12-30T11:00:00Z', run: { id: 5, number: 5 }, fresh: [{ title: 'a' }], written: 3 }), r({ at: '2026-12-30T09:00:00Z' })]
  const got = rows(list, [run(8, '2026-12-30T11:50:00Z', null), run(7, '2026-12-30T11:40:00Z', 'failure'), run(6, '2026-12-30T11:20:00Z'), run(5, '2026-12-30T10:59:00Z'), run(1, '2026-12-30T08:00:00Z')])
  expect(got.map((x) => x.result)).toEqual(['Running now', 'Failed', 'Checked, not due yet', '1 new story, 3 breakdowns', 'Refreshed'])
  expect(got[3]!.run!.id).toBe(5)
  expect(rows(list, [{ ...run(10, '2026-12-30T11:58:00Z', null), path: '.github/workflows/timer.yml' }])).toHaveLength(2)
  expect(rows(list, [{ ...run(9, '2026-12-30T11:55:00Z'), event: 'workflow_dispatch', actor: { login: 'github-actions[bot]' } }])[0]!.by).toBe('timer')
  expect(rows(list, [run(5, '2026-12-30T10:59:00Z', 'failure')])[0]).toMatchObject({ bad: true, result: 'Failed before going online' })
})

afterEach(() => vi.unstubAllGlobals())
test('reads visits for the dashboard, and sends the key only as a header', async () => {
  const asked: string[] = []
  vi.stubGlobal('fetch', async (u: string, o: { headers: Record<string, string> }) => {
    asked.push(u); expect(u).not.toContain('secret'); expect(o.headers.authorization).toBe('Bearer secret')
    const hourly = Array.from({ length: 24 }, (_, h) => (h === 9 ? 2 : 0))
    return new Response(JSON.stringify(u.includes('/total') ? { total: 4, stats: [{ day: '2026-12-29', hourly, daily: 2 }, { day: '2026-12-30', hourly, daily: 2 }] } : u.includes('/hits') ? { hits: u.includes('include_paths') ? [{ path: 'reader-new', title: '', event: true, count: 7 }] : [{ path: '/home', title: 'home', event: false, count: 3 }, ...['new', 'week', 'day'].map((n) => ({ path: `reader-${n}`, title: '', event: true, count: 1, stats: n === 'day' ? [{ day: '2026-12-30', hourly, daily: 2 }] : [] }))] } : { stats: [{ id: 'a', name: '', count: 4 }] }))
  })
  const t = await traffic('secret', now, 0)
  expect(asked[0]).toBe('https://kaps-reporting.goatcounter.com/api/v0/stats/total?start=2026-12-24T12:00:00Z&end=2026-12-30T13:00:00Z')
  expect([t.hours[9], t.days, t.pages.length, t.places[0]]).toEqual([2, [{ day: '2026-12-29', count: 2 }, { day: '2026-12-30', count: 0 }], 1, { name: 'Unknown', count: 4 }])
  expect(t.people).toEqual({ days: [{ day: '2026-12-29', count: 0, fresh: 0 }, { day: '2026-12-30', count: 2, fresh: 0 }], week: 0, ever: 7 })
  vi.stubGlobal('fetch', async () => new Response('', { status: 403 }))
  await expect(traffic('secret', now, 0)).rejects.toThrow('may not read statistics')
})

test('each device is counted once ever, once a week and once a day', () => {
  const thu = new Date(2026, 11, 31, 9), first = owed(thu, {})
  expect(first.send).toEqual(['reader-new', 'reader-week', 'reader-day'])
  expect(owed(new Date(2026, 11, 31, 23), first.next).send).toEqual([])
  const fri = owed(new Date(2027, 0, 1, 0, 5), first.next)
  expect(fri.send).toEqual(['reader-day'])
  expect(owed(new Date(2027, 0, 4, 8), fri.next).send).toEqual(['reader-week', 'reader-day'])
  expect(owed(new Date(2027, 0, 3, 8), fri.next).send).toEqual(['reader-day']) // Sunday still belongs to the same week
})

test('a refused detail does not lose the other numbers', async () => {
  vi.stubGlobal('fetch', async (u: string) => (u.includes('include_paths') ? new Response('{"error":"unknown path"}', { status: 400 })
    : new Response(JSON.stringify(u.includes('/total') ? { total: 1, stats: [{ day: '2026-12-30', daily: 1 }] } : u.includes('/hits') ? { hits: [{ path: 'reader-new', title: '', event: true, count: 2 }] } : { stats: [{ id: 'a', name: 'Android', count: 4 }] }))))
  const t = await traffic('secret', now, 0)
  expect([t.people!.ever, t.systems[0]!.name, t.days[0]!.count]).toEqual([2, 'Android', 1])
})

test('everything covers the same 7 days, even when an eighth comes along', async () => {
  const stats = Array.from({ length: 8 }, (_, n) => ({ day: `2026-12-${24 + n}`, daily: 1, hourly: [1] }))
  vi.stubGlobal('fetch', async (u: string) => new Response(JSON.stringify(u.includes('/total') ? { total: 8, stats } : u.includes('/hits') ? { hits: [{ path: '/home', title: 'home', event: false, count: 8, stats }] } : { stats: [] })))
  const t = await traffic('secret', now, 0)
  expect([t.days.length, t.days[0]!.day, t.hours[0], t.pages[0]!.count]).toEqual([7, '2026-12-25', 7, 7])
})
