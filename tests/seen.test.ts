import { beforeEach, expect, test, vi } from 'vitest'

const store = new Map<string, string>()
const open = async () => { vi.resetModules(); return import('../src/seen.ts') }
beforeEach(() => {
  store.clear()
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) })
})
const p = (id: string, ...also: string[]) => ({ id, also })

test('a seen story stays away after a reload, and new ones stay', async () => {
  (await open()).markSeen(p('a'))
  expect((await open()).unseen([p('a'), p('b')])).toEqual([p('b')])
})
test('another report about a seen story does not bring it back', async () => {
  const { markSeen, isSeen } = await open()
  markSeen(p('a', 'b'))
  expect([isSeen(p('b')), isSeen(p('c', 'a')), isSeen(p('c'))]).toEqual([true, true, false])
})
test('works with damaged or blocked storage', async () => {
  store.set('seen-stories', '{oops')
  expect((await open()).isSeen(p('a'))).toBe(false)
  vi.stubGlobal('localStorage', { getItem: () => { throw new Error() }, setItem: () => { throw new Error() } })
  const s = await open(); s.markSeen(p('a')); expect(s.isSeen(p('a'))).toBe(true)
})
