import { expect, test } from 'vitest'
import { art, SMALL, topicOf, WIDE, type Topic } from '../src/art.ts'

const topics: Topic[] = ['flaw', 'malware', 'breach', 'outage', 'release', 'ai', 'research', 'news']

test('every topic draws a cover with one bright part, for any story and both sizes', () => {
  for (const topic of topics) for (const size of [WIDE, SMALL]) for (let i = 0; i < 60; i++) {
    const shapes = art(topic, `story-${i}`, size)
    expect(shapes.some((s) => s.tone === 'lit' && s.d), `${topic} ${size.w} ${i}`).toBe(true)
    expect(shapes.map((s) => s.d).join('')).not.toMatch(/NaN|undefined|Infinity/)
    expect(shapes.length).toBeLessThan(30)
  }
})

test('a story keeps its cover, and two stories on one topic look different', () => {
  for (const topic of topics) {
    expect(art(topic, 'one', WIDE)).toEqual(art(topic, 'one', WIDE))
    expect(art(topic, 'one', WIDE)).not.toEqual(art(topic, 'two', WIDE))
  }
})

test('topics come from the kind first, then from the headline', () => {
  expect(topicOf({ kind: 'Outage', headline: 'Claude models are down' })).toBe('outage')
  expect(topicOf({ kind: 'News', headline: 'Attackers steal keys from a host' })).toBe('breach')
  expect(topicOf({ kind: 'Research', headline: 'How language models pick a word' })).toBe('ai')
  expect(topicOf({ kind: 'Research', headline: 'Uber moves its data lake' })).toBe('research')
  expect(topicOf({ kind: 'Developer talk', headline: 'Why I like small tools' })).toBe('news')
})
