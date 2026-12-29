import { expect, test } from 'vitest'
import { live, liveItem, type LiveItem } from '../src/content/live.ts'
import { ago } from '../src/ago.ts'
import { fromAdvisories, fromFeed, fromKev, fromMalware, isTech, merge, newer } from '../scripts/lib/live.ts'

const adv = (o: object = {}, pkg = 'node-forge', eco = 'npm', fix: string | null = '1.4.5') => ({
  ghsa_id: 'G', summary: 'Bypass', severity: 'high', type: 'reviewed', html_url: 'https://github.com/advisories/G', published_at: '2026-12-29T18:00:00Z', withdrawn_at: null,
  cvss: { score: 7 }, vulnerabilities: [{ package: { ecosystem: eco, name: pkg }, first_patched_version: fix }], ...o })
const popular = () => 1_000_000
const feed = (o: object) => fromFeed({ source: 'Hacker News', official: false, title: 'OpenSSH 10.7', url: 'https://a.dev/1', published: '2026-12-29T10:00:00.000Z', summary: '562 points. Discussion: x', ...o })

test('flaws in one package become one card with the newest fix', () => {
  const got = fromAdvisories([adv(), adv({}, 'node-forge', 'npm', '1.4.10'), adv()], popular)
  expect(got).toHaveLength(1)
  expect(got[0]).toMatchObject({ title: '3 security flaws found in node-forge', fixed: '1.4.10 or newer', affected: 'node-forge (npm)' })
  expect(liveItem.safeParse(got[0]).success).toBe(true)
})
test('never claims a full fix when one flaw has none', () => {
  expect(fromAdvisories([adv(), adv({}, 'node-forge', 'npm', null)], popular)[0]!.fixed).toBe('Some fixed in 1.4.5')
  expect(fromAdvisories([adv({}, 'x', 'npm', null)], popular)[0]!.fixed).toBe('No fix listed yet')
})
test('little-used packages only appear when critical, and withdrawn ones never', () => {
  expect(fromAdvisories([adv()], () => 10)).toEqual([])
  expect(fromAdvisories([adv({ severity: 'critical' })], () => 10)[0]!.urgent).toBe(true)
  expect(fromAdvisories([adv({ withdrawn_at: '2026-12-29T19:00:00Z' })], popular)).toEqual([])
})
test('versions compare as numbers', () => { expect(newer('1.10.0', '1.9.9')).toBe(true); expect(newer('1.4.5', '1.4.5')).toBe(false); expect(newer('2.0.0', '2.0.0-rc1')).toBe(true) })
test('malicious packages share one card a day', () => {
  const got = fromMalware([adv({ type: 'malware' }, 'a'), adv({ type: 'malware' }, 'b')])
  expect(got.map((i) => i.title)).toEqual(['2 malicious npm packages reported'])
})
test('exploited flaws show a day, not an invented time', () => {
  expect(fromKev(JSON.stringify({ vulnerabilities: [{ cveID: 'CVE-1', vendorProject: 'SonicWall', product: 'SMA1000', dateAdded: '2026-12-28' }] }))[0])
    .toMatchObject({ dayOnly: true, urgent: true, icon: 'sonicwall', at: '2026-12-28T00:00:00.000Z' })
})
test('news sites give a headline and a link, never their text', () => {
  expect(feed({ source: 'BleepingComputer', summary: 'Their words' })!.text).toBeUndefined()
  expect(feed({ source: 'Go', official: true, summary: 'Own words' })!.text).toBe('Own words')
  expect(feed({})!.text).toBe('562 points on Hacker News.')
})
test('drops planned maintenance and talk that is not about tech', () => {
  expect(feed({ source: 'Cloudflare status', official: true, title: 'DFW (Dallas) on 2026-12-30' })).toBeUndefined()
  expect(isTech('Mosquito biting preferences at a large music festival')).toBe(false)
  expect(isTech('Linux man-pages are no longer maintained')).toBe(true)
})
test('merging removes repeats, old items and future ones, newest first', () => {
  const i = (id: string, at: string, url = `https://a.dev/${id}`): LiveItem => ({ ...feed({})!, id, at, url })
  const now = new Date('2026-12-30T00:00:00Z')
  const got = merge([[i('a', '2026-12-28T00:00:00.000Z'), i('b', '2026-12-29T00:00:00.000Z')], [i('a', '2026-12-28T00:00:00.000Z', 'https://a.dev/z'), i('c', '2026-12-29T01:00:00.000Z', 'http://www.a.dev/b/?utm=1'), i('d', '2026-12-01T00:00:00.000Z'), i('e', '2027-01-02T00:00:00.000Z')]], now, 7)
  expect(got.map((x) => x.id)).toEqual(['b', 'a'])
})
test('refuses unsafe links', () => { expect(live.safeParse({ updated: '2026-12-29T00:00:00Z', items: [{ ...feed({}), url: 'javascript:alert(1)' }] }).success).toBe(false) })
test('says how long ago in plain words', () => {
  const now = Date.parse('2026-12-29T12:00:00Z')
  expect(['2026-12-29T12:00:00Z', '2026-12-29T11:40:00Z', '2026-12-29T11:00:00Z', '2026-12-28T10:00:00Z', '2026-12-26T12:00:00Z'].map((t) => ago(t, now))).toEqual(['just now', '20 min ago', '1 hour ago', 'yesterday', '3 days ago'])
})
