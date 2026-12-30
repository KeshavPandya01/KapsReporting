import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { plainProblems } from '../scripts/lib/facts.ts'
import { search } from '../src/search.ts'
import { toPosts, type Post } from '../src/post.ts'
import { key } from '../src/key.ts'
import type { Edition } from '../src/content/schema.ts'
import type { LiveItem } from '../src/content/live.ts'

const edition = JSON.parse(readFileSync(new URL('./data/sample-edition.json', import.meta.url), 'utf8')) as Edition
const item: LiveItem = { id: 'x', kind: 'News', icon: 'citrix', title: 'Citrix discloses breach', source: 'B', official: false, url: 'https://a.dev/1', at: '2026-12-29T10:00:00.000Z', about: 'Attackers took data.' }
const posts = toPosts([edition], [item])

test('catches numbers that are not in the article', () => {
  expect(plainProblems('About 280 flights and 1,500 people', 'In all, 280 flights and 1500 people were hit')).toEqual([])
  expect(plainProblems('About 300 flights', '280 flights')).toEqual(['The number 300 is not in the article.'])
})
test('catches copied sentences, not shared phrases', () => {
  const a = 'The attacker used a stolen employee password to enter the test environment and then copied source code from two private repositories.'
  expect(plainProblems(a, a)[0]).toContain('Copied word for word')
  expect(plainProblems('Someone entered the test environment with a stolen employee password.', a)).toEqual([])
})
test('a written breakdown replaces the short one, and a skipped story disappears', () => {
  const id = key('x'), full = { ...edition.stories[0]!, id, headline: 'Written in full' }
  const got = toPosts([], [item], [{ id, at: item.at, story: full }])
  expect(got).toHaveLength(1)
  expect(got[0]).toMatchObject({ id, headline: 'Written in full', at: item.at })
  expect(got[0]!.how?.steps?.length).toBeGreaterThan(1)
  expect(toPosts([], [item], [{ id, at: item.at, skip: true }])).toEqual([])
  expect(toPosts([], [item], [{ id, at: item.at, tries: 2 }])[0]!.headline).toBe(item.title)
})
test('search needs every word, ignores case and accents, and puts headline matches first', () => {
  expect(search(posts, 'CITRIX breach').map((p) => p.headline)).toEqual(['Citrix discloses breach'])
  expect(search(posts, 'citrix banana')).toEqual([])
  expect(search(posts, '  ')).toHaveLength(posts.length)
  expect(search([{ ...posts[0]!, headline: 'Café outage' }] as Post[], 'cafe')).toHaveLength(1)
  const some = search(posts, 'python'); expect(some[0]!.headline.toLowerCase()).toContain('python')
})

test('a report about the same event joins the other story', () => {
  const cve: LiveItem = { ...item, id: 'cve', title: 'Flaw in Widget', url: 'https://a.dev/2', at: '2026-12-28T10:00:00.000Z' }
  const story = { ...edition.stories[0]!, id: key('x'), headline: 'Written in full' }
  const got = toPosts([], [item, cve], [{ id: key('x'), at: item.at, story, same: key('cve') }])
  expect(got).toHaveLength(1)
  expect(got[0]).toMatchObject({ id: key('cve'), headline: 'Written in full', at: cve.at })
  expect(got[0]!.also).toContain(key('x'))
  expect(got[0]!.sources.map((s) => s.url)).toEqual(expect.arrayContaining([item.url, cve.url]))
  const hand = toPosts([edition], [item], [{ id: key('x'), at: item.at, story, same: edition.stories[0]!.id }])
  expect(hand).toHaveLength(edition.stories.length)
  expect(hand.some((p) => p.headline === 'Written in full')).toBe(false)
  expect(toPosts([], [item], [{ id: key('x'), at: item.at, story, same: 'gone' }])).toHaveLength(1)
})

test('an official record keeps its facts when an explanation is added', () => {
  const flaw: LiveItem = { id: 'v', kind: 'Vulnerability', icon: 'npm', title: 'Flaw in widget', source: 'GitHub', official: true, url: 'https://a.dev/3', at: item.at, about: 'Bad input runs code.', affected: 'widget (npm)', fixed: '2.0.1', urgent: true,
    detail: { score: 9.8, versions: [{ name: 'widget', affected: '< 2.0.1', fixed: '2.0.1' }], check: 'npm ls widget', flaws: [{ title: 'Flaw', url: 'https://a.dev/3' }] } }
  const story = { ...edition.stories[0]!, id: key('v'), headline: 'Explained', kind: 'News' as const, urgency: 'know' as const, action: 'Something else' }
  const p = toPosts([], [flaw], [{ id: key('v'), at: item.at, story }])[0]!
  expect(p).toMatchObject({ headline: 'Explained', kind: 'Vulnerability', urgency: 'act-now', affected: 'widget (npm)', action: 'Update widget to 2.0.1.' })
  expect(p.check).toMatchObject({ code: 'npm ls widget', table: { rows: [['widget', '< 2.0.1', '2.0.1']] } })
  expect(p.check!.list).toContain('Official severity: 9.8 out of 10')
  expect(p.how!.steps!.length).toBeGreaterThan(1)
})
