import { expect, test } from 'vitest'
import { dropRepeats, pictured, preview } from '../scripts/lib/explain.ts'
import type { LiveItem } from '../src/content/live.ts'
import { toPosts } from '../src/post.ts'
import { key } from '../src/key.ts'

const at = 'https://a.dev/news/1', og = (url: string, more = '') => `<meta property="og:image" content="${url}">${more}`
test.each([
  ['https://a.dev/x.jpg', 'https://a.dev/x.jpg'], ['/x.png?a=1&amp;b=2', 'https://a.dev/x.png?a=1&b=2'], ['http://a.dev/x.jpg', 'https://a.dev/x.jpg'],
  ['https://a.dev/logo.png', ''], ['https://a.dev/x.svg', ''], ['javascript:alert(1)', ''], ['data:image/png;base64,AA', ''], ['', ''],
])('%s becomes %s', (url, want) => expect(pictured(og(url), at)).toBe(want))
test('small and upright pictures are left out', () => {
  expect(pictured(og('https://a.dev/x.jpg', '<meta property="og:image:width" content="200">'), at)).toBe('')
  expect(pictured(og('https://a.dev/x.jpg', '<meta property="og:image:width" content="600"><meta property="og:image:height" content="900">'), at)).toBe('')
})
test('reads tags in any order, and falls back to the other kind', () => expect(pictured(`<meta content='https://a.dev/t.jpg' name='twitter:image'>`, at)).toBe('https://a.dev/t.jpg'))
test('a banner used on many stories is dropped, but two stories may share a photo', () => {
  const items = [{ image: 'a' }, { image: 'a' }, { image: 'a' }, { image: 'b' }, { image: 'b' }, {}]
  dropRepeats(items)
  expect(items).toEqual([{ image: '' }, { image: '' }, { image: '' }, { image: 'b' }, { image: 'b' }, {}])
})
test('a busy site is not remembered as having no picture', async () => {
  const real = globalThis.fetch
  try {
    globalThis.fetch = async () => new Response('busy', { status: 429 })
    expect(await preview(at)).toBeUndefined()
    globalThis.fetch = async () => new Response(og('https://a.dev/x.jpg'), { headers: { 'content-type': 'text/html' } })
    expect(await preview(at)).toEqual({ about: '', image: 'https://a.dev/x.jpg' })
  } finally { globalThis.fetch = real }
})
test('a story shows its picture and says whose it is, also when another report had it', () => {
  const item = (id: string, o: Partial<LiveItem> = {}): LiveItem => ({ id, kind: 'News', icon: 'citrix', title: 'Citrix discloses customer breach', source: 'X', official: false, url: id, at: '2026-12-29T10:00:00.000Z', about: 'Citrix said attackers took data.', ...o })
  const one = item('https://www.one.dev/1'), two = item('https://two.dev/2', { image: 'https://two.dev/p.jpg' })
  expect(toPosts([], [one, two])).toMatchObject([{ id: key(one.id), picture: { url: 'https://two.dev/p.jpg', from: 'two.dev' } }])
  expect(toPosts([], [one])[0]!.picture).toBeUndefined()
})
