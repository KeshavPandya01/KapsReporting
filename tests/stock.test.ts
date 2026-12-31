import { existsSync } from 'node:fs'
import { expect, test } from 'vitest'
import type { LiveItem } from '../src/content/live.ts'
import { toPosts } from '../src/post.ts'
import { STOCK } from '../src/stock.ts'

test('every stock photo exists', () => {
  for (const name of Object.values(STOCK).flat()) expect(existsSync(`src/stock/${name}.webp`), name).toBe(true)
})
const outage = (n: number): LiveItem => ({ id: `https://s${n}.dev/${n}`, kind: 'Outage', icon: 'cloud', title: `Service ${n} is down`, source: 'S status', official: true, url: `https://s${n}.dev/${n}`, text: 'We are investigating errors.', at: `2026-12-29T${10 + n}:00:00.000Z` })
test('neighbours get different photos, and a new story does not change the others', () => {
  const six = toPosts([], [0, 1, 2, 3, 4, 5].map(outage)), seven = toPosts([], [0, 1, 2, 3, 4, 5, 6].map(outage))
  expect(six).toHaveLength(6)
  for (let n = 0; n < 3; n++) expect(new Set(six.slice(n, n + 4).map((p) => p.stock)).size).toBe(4)
  expect(seven.slice(1).map((p) => p.stock)).toEqual(six.map((p) => p.stock))
})
