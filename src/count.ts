/** The account name from goatcounter.com. It is public, not a secret. Empty means nothing is counted. */
export const COUNTER: string = import.meta.env.VITE_COUNTER ?? 'kaps-reporting'
const OFF = 'not-counted'

export const dashboard = COUNTER && `https://${COUNTER}.goatcounter.com`
export const isOff = () => { try { return localStorage.getItem(OFF) === '1' } catch { return false } }
export const setOff = (off: boolean) => { try { if (off) localStorage.setItem(OFF, '1'); else localStorage.removeItem(OFF) } catch { /* private window */ } }

export type Hit = { path: string; title?: string; event?: boolean }
export function address(code: string, hit: Hit, from: string, size: string): string {
  const q = new URLSearchParams({ p: hit.path, ...(hit.title && { t: hit.title }), ...(hit.event && { e: 'true' }), ...(from && { r: from }), s: size, rnd: Math.random().toString(36).slice(2, 8) })
  return `https://${code}.goatcounter.com/count?${q}`
}

let from = typeof document === 'undefined' ? '' : document.referrer
/** Counts a screen or an action. No cookies, no name, no search words. Tests, previews and this computer's own runs are left out. */
export function count(path: string, title?: string, event = false) {
  if (!COUNTER || !import.meta.env.PROD || window.__NEWS__ || navigator.webdriver || isOff() || /^(localhost|127\.)/.test(location.hostname)) return
  new Image().src = address(COUNTER, { path, title, event }, from, `${screen.width},${screen.height},${devicePixelRatio}`)
  from = '' // only the first screen of a visit came from somewhere else
}
