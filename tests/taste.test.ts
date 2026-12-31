import { expect, test } from 'vitest'
import type { Post } from '../src/post.ts'
import { forYou, none, parse, STACK, TOPICS, yoursFirst } from '../src/taste.ts'

const post = (o: Partial<Post>) => ({ id: 'a', also: [], icons: ['code'], kind: 'News', headline: 'Something', summary: '', affected: 'People', ...o }) as Post
const likes = (stack: string[], topics: string[] = []) => forYou({ asked: true, stack, topics })

test.each<[string, Partial<Post>, boolean]>([
  ['python', { icons: ['pypi'] }, true], ['python', { headline: 'Django 6 is out' }, true], ['python', { icons: ['rust'] }, false],
  ['go', { headline: 'Go 1.28 speeds up maps' }, true], ['go', { headline: 'Why did you go to the web' }, false], ['go', { headline: 'The board game Go' }, false],
  ['react', { headline: 'How users react to AI' }, false], ['react', { headline: 'React 20 is out' }, true],
  ['java', { headline: 'JavaScript engines compared' }, false], ['databases', { headline: 'MariaDB accepts AI code' }, true], ['dotnet', { affected: 'Umbraco (NuGet)' }, true],
])('%s: %o is %s', (id, o, yes) => expect(likes([id])(post(o))).toBe(yes))
test('topics', () => {
  expect(likes([], ['flaws'])(post({ kind: 'Malware' }))).toBe(true)
  expect(likes([], ['outages'])(post({ kind: 'Malware' }))).toBe(false)
  expect(likes([], ['india'])(post({ summary: 'RBI asks banks to act' }))).toBe(true)
  expect(likes([], ['india'])(post({ summary: 'Indiana passes a law' }))).toBe(false)
})
test('your stories come first and nothing is lost', () => {
  const a = post({ id: '1' }), b = post({ id: '2', icons: ['rust'] }), c = post({ id: '3' })
  expect(yoursFirst([a, b, c], { asked: true, stack: ['rust'], topics: [] })).toEqual([b, a, c])
  expect(yoursFirst([a, b, c], none)).toEqual([a, b, c])
})
test('damaged or old saved picks are cleaned', () => {
  expect(parse('{')).toEqual(none)
  expect(parse('[]')).toEqual(none)
  expect(parse('{"asked":true,"stack":["go","cobol",5],"topics":"x"}')).toEqual({ asked: true, stack: ['go'], topics: [] })
})
test('ids are unique', () => { const ids = [...STACK, ...TOPICS].map((c) => c.id); expect(new Set(ids).size).toBe(ids.length) })
