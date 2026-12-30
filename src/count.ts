import { COUNTER_NAME } from './counter.ts'

/** Empty means nothing is counted. */
export const COUNTER: string = import.meta.env.VITE_COUNTER ?? COUNTER_NAME
const OFF = 'not-counted'

export const dashboard = COUNTER && `https://${COUNTER}.goatcounter.com`
export const isOff = () => { try { return localStorage.getItem(OFF) === '1' } catch { return false } }
export const setOff = (off: boolean) => { try { if (off) localStorage.setItem(OFF, '1'); else localStorage.removeItem(OFF) } catch { /* private window */ } }

export type Hit = { path: string; title?: string; event?: boolean }
export function address(code: string, hit: Hit, from: string, size: string): string {
  const q = new URLSearchParams({ p: hit.path, ...(hit.title && { t: hit.title }), ...(hit.event && { e: 'true' }), ...(from && { r: from }), s: size, rnd: Math.random().toString(36).slice(2, 8) })
  return `https://${code}.goatcounter.com/count?${q}`
}

const counting = () => !!COUNTER && import.meta.env.PROD && !window.__NEWS__ && !navigator.webdriver && !isOff() && !/^(localhost|127\.)/.test(location.hostname)

let from = typeof document === 'undefined' ? '' : document.referrer
/** Counts a screen or an action. No cookies, no name, no search words. Tests, previews and this computer's own runs are left out. */
export function count(path: string, title?: string, event = false) {
  if (!counting()) return
  new Image().src = address(COUNTER, { path, title, event }, from, `${screen.width},${screen.height},${devicePixelRatio}`)
  from = '' // only the first screen of a visit came from somewhere else
}

const pad = (n: number) => String(n).padStart(2, '0')
const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
/** Which "+1"s this device still owes: its first visit ever, its first today, its first since Monday. */
export function owed(now: Date, last: { day?: string; week?: string }): { send: string[]; next: { day: string; week: string } } {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
  const next = { day: dayOf(now), week: dayOf(monday) }
  return { send: [...(last.day ? [] : ['reader-new']), ...(last.week === next.week ? [] : ['reader-week']), ...(last.day === next.day ? [] : ['reader-day'])], next }
}
const READER = 'last-counted'
/** Counts people without an ID: the device remembers when it was last counted, and only a plain "+1" is sent. */
export function countReader() {
  if (!counting()) return
  try {
    const { send, next } = owed(new Date(), JSON.parse(localStorage.getItem(READER) ?? '{}') ?? {})
    localStorage.setItem(READER, JSON.stringify(next)) // first, so a device that can't remember is never counted again and again
    for (const s of send) count(s, undefined, true)
  } catch { /* no storage: not counted */ }
}
