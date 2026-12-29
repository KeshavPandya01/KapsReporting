import { expect, test } from 'vitest'
import { parseAdvisories, parseFeed, parseHackerNews, parseKev, plain, recent, type Item } from '../scripts/lib/feeds.ts'

test('reads RSS, including a feed with a single item', () => {
  const [i, ...rest] = parseFeed(`<rss><channel><title>x</title><item><title><![CDATA[Node 26 &amp; more]]></title>
    <link>https://a.dev/1</link><pubDate>Tue, 29 Dec 2026 10:00:00 GMT</pubDate><description>&lt;p&gt;Hello &lt;b&gt;you&lt;/b&gt;&lt;/p&gt;</description></item></channel></rss>`)
  expect(rest).toEqual([])
  expect(i).toEqual({ title: 'Node 26 & more', url: 'https://a.dev/1', published: '2026-12-29T10:00:00.000Z', summary: 'Hello you' })
})
test('reads Atom and prefers the page link over the feed link', () => {
  const [i] = parseFeed(`<feed xmlns="http://www.w3.org/2005/Atom"><entry><title type="html">Go</title>
    <link rel="self" href="https://a.dev/self"/><link rel="alternate" href="https://a.dev/go"/><updated>2026-12-29T01:00:00Z</updated></entry></feed>`)
  expect(i).toMatchObject({ title: 'Go', url: 'https://a.dev/go', published: '2026-12-29T01:00:00.000Z' })
})
test('an empty feed is fine, but a web page is an error', () => {
  expect(parseFeed('<rss><channel><title>quiet</title></channel></rss>')).toEqual([])
  expect(() => parseFeed('<html><body>Blocked</body></html>')).toThrow('not an RSS')
})
test('reads advisories, the exploited list and Hacker News', () => {
  expect(parseAdvisories(JSON.stringify([{ severity: 'critical', summary: 'Bad', html_url: 'https://g/1', published_at: '2026-12-29T00:00:00Z', description: 'd',
    vulnerabilities: [{ package: { ecosystem: 'npm', name: 'keyv' } }, { package: { ecosystem: 'npm', name: 'keyv' } }] }]))[0])
    .toMatchObject({ title: 'critical: Bad', summary: 'npm keyv. d' })
  expect(parseKev(JSON.stringify({ vulnerabilities: [{ cveID: 'CVE-1', vulnerabilityName: 'V', dateAdded: '2026-12-29' }] }))[0]!.published).toBe('2026-12-29T23:59:59.000Z')
  expect(parseHackerNews(JSON.stringify({ hits: [{ objectID: '7', title: 'Ask', url: null, points: 200, created_at: '2026-12-29T00:00:00Z' }] }))[0]!.url).toBe('https://news.ycombinator.com/item?id=7')
})
test('plain text drops scripts and shortens', () => {
  expect(plain('<script>alert(1)</script>ok')).toBe('ok')
  expect(plain('It&#x27;s &#8220;fine&#8221; &#39;now&#39;')).toBe('It\'s “fine” \'now\'')
  expect(plain('x'.repeat(500), 10)).toBe('xxxxxxxxx…')
})
test('recent keeps the window, newest first, without repeats, undated items or unsafe links', () => {
  const at = (url: string, published: string): Item => ({ source: 's', official: true, title: url, url, published, summary: '' })
  const got = recent([
    at('https://a/old', '2026-12-27T00:00:00.000Z'), at('https://a/1', '2026-12-29T01:00:00.000Z'), at('https://a/2', '2026-12-29T05:00:00.000Z'),
    at('https://a/1/?utm_source=x', '2026-12-29T00:30:00.000Z'), at('https://a/none', ''), at('https://a/planned', '2027-01-26T00:00:00.000Z'), at('javascript:alert(1)', '2026-12-29T05:00:00.000Z'),
    at('https://n/item?id=1', '2026-12-29T03:00:00.000Z'), at('https://n/item?id=2', '2026-12-29T02:00:00.000Z'),
  ], new Date('2026-12-29T12:00:00Z'), 24)
  expect(got.map((i) => i.url)).toEqual(['https://a/2', 'https://n/item?id=1', 'https://n/item?id=2', 'https://a/1'])
})
