import { expect, test } from 'vitest'
import { parseAnthropic } from '../scripts/lib/feeds.ts'
import { mainText } from '../scripts/lib/article.ts'
import { sourcesSince, wanted } from '../scripts/lib/sources.ts'

const all = sourcesSince(new Date('2026-12-23T00:00:00Z')), get = (n: string) => all.find((s) => s.name === n)!
test('every source has its own name and a secure address', () => {
  expect(new Set(all.map((s) => s.name)).size).toBe(all.length)
  expect(all.every((s) => s.url.startsWith('https://'))).toBe(true)
})
test('noisy sources keep only what developers need', () => {
  const keeps = (n: string, t: string) => wanted(get(n), t)
  expect(keeps('The Hindu', 'Jio Financial Services reports cyber incident at payments bank')).toBe(true)
  expect(keeps('ETtech', 'Nexus, Bessemer-backed MoveInSync files draft papers for IPO')).toBe(false)
  expect(keeps('Inc42', 'Startup wins hackathon')).toBe(false)
  expect(keeps('Stripe status', 'Scheduled maintenance for Swish - Nordea')).toBe(false)
  expect(keeps('AWS', 'Amazon RDS now available in the Mumbai Region')).toBe(false)
  expect(keeps('AWS', 'Amazon EC2 supports Organizations and OUs in Allowed AMIs')).toBe(true)
  expect(keeps('Chrome releases', 'Dev Channel Update for ChromeOS')).toBe(false)
  expect(keeps('VS Code', 'Visual Studio Code 1.152 (Insiders)')).toBe(false)
})
test('reads Anthropic’s news page, and says so when it changes', () => {
  const page = String.raw`x{\"articleType\":\"news\",\"linkedUrl\":null,\"publishedOn\":\"2026-12-21\",\"topics\":[\"safety\"],\"slug\":{\"_type\":\"slug\",\"current\":\"a-new-post\"},\"title\":\"A new post\",\"translationOf\":null,\"summary\":\"What it says.\"}`
  expect(parseAnthropic(page)).toEqual([{ title: 'A new post', url: 'https://www.anthropic.com/news/a-new-post', published: '2026-12-21T00:00:00.000Z', summary: 'What it says.' }])
  expect(() => parseAnthropic('<html></html>')).toThrow('changed')
})

test('reads the real article, not a small related box', () => {
  const body = 'Attackers copied data from the server. '.repeat(60)
  expect(mainText(`<div>${body}</div><article>Related: another story</article>`)).toContain('Attackers copied data')
  expect(mainText(`<div>Menu words</div><article>${body}</article>`)).not.toContain('Menu words')
})
