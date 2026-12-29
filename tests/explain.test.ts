import { expect, test } from 'vitest'
import { command, described, prose, route, updates } from '../scripts/lib/explain.ts'
import { related } from '../src/related.ts'

test('reads the attack route from both versions of the severity score', () => {
  const v3 = route('CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:U/C:H/I:N/A:L')!
  expect(v3.map((s) => `${s.label}: ${s.note}`)).toEqual(['Attacker: Over the internet', 'Signing in: Not needed', 'Someone’s click: Needed', 'Special setup: Not needed', 'Read your data: Yes', 'Take it down: Partly'])
  expect(v3.map((s) => !!s.good)).toEqual([false, false, true, false, false, false])
  const v4 = route('CVSS:4.0/AV:L/AC:L/AT:P/PR:H/UI:N/VC:H/VI:H/VA:H/SC:N/SI:N/SA:N')!
  expect(v4[0]!.note).toBe('Already on the machine'); expect(v4[3]!.note).toBe('Needed'); expect(v4).toHaveLength(7)
  expect(route('')).toBeUndefined()
})
test('explains in plain text and stops before attack instructions', () => {
  const t = prose('## Summary\n\nThe `parse()` call trusts [input](https://x.dev) from strangers.\n\n```js\nevil()\n```\n\n## Proof of Concept\n\nSend this request to break it open quickly.')
  expect(t).toBe('The parse() call trusts input from strangers.')
  expect(prose('A sentence that is fairly long and useful. '.repeat(40), 200).length).toBeLessThanOrEqual(200)
})
test('never offers a command for a package name with shell characters', () => {
  expect(command('npm', '@scope/pkg')).toBe('npm ls @scope/pkg')
  expect(command('npm', 'x; rm -rf ~')).toBeUndefined()
  expect(command('pip', '$(curl evil)')).toBeUndefined()
  expect(command('unknown', 'x')).toBeUndefined()
})
test('puts outage updates in the order they happened', () => {
  const u = (t: string, s: string) => `<p> <small>Dec <var data-var='date'>22</var>, <var data-var='time'>${t}</var> UTC</small><br> <strong>${s}</strong> - Words here. </p>`
  expect(updates(u('16:43', 'Resolved') + u('16:30', 'Investigating'))).toEqual([{ when: 'Dec 22, 16:30 UTC', state: 'Investigating', text: 'Words here.' }, { when: 'Dec 22, 16:43 UTC', state: 'Resolved', text: 'Words here.' }])
  const many = updates(Array.from({ length: 30 }, (_, n) => u(`10:${n + 10}`, n === 29 ? 'First' : 'Update')).join(''))
  expect(many).toHaveLength(10); expect(many[0]!.state).toBe('First')
})
test('reads a page description in either attribute order', () => {
  expect(described('<meta content="A long enough description of the page here" property="og:description">')).toBe('A long enough description of the page here')
  expect(described('<meta name="description" content="short">')).toBe('')
})
test('links stories about the same thing only', () => {
  const all = [{ id: 'a', headline: 'Ansible Galaxy taken offline after a security breach' }, { id: 'b', headline: 'Security breach confirmed at Blackboard' }]
  expect(related({ id: 'z', headline: 'Red Hat takes Ansible Galaxy offline following security breach' }, all).map((x) => x.id)).toEqual(['a'])
})
