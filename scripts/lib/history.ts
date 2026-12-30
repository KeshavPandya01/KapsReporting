import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import type { History, Refresh, Traffic } from '../../src/monitor/health.ts'
import { seal, unseal } from '../../src/monitor/lock.ts'

// The readable copy stays on this machine. Only a locked copy goes on the site, and none at all without a password.
const folder = new URL('../../inbox/', import.meta.url), file = new URL('status.json', folder)
const site = new URL('../../public/content/status.json', import.meta.url)
const password = process.env.MONITOR_PASSWORD ?? ''

/** Reads a saved history. Anything unreadable counts as empty: monitoring must never stop the news. */
export function lines(text: string | undefined): History {
  try { const x = JSON.parse(text ?? ''); return { refreshes: Array.isArray(x.refreshes) ? x.refreshes : [], ...(Array.isArray(x.traffic?.days) && { traffic: x.traffic }) } } catch { return { refreshes: [] } }
}
async function unlocked(text: string): Promise<string | undefined> {
  try { const box = JSON.parse(text); return box.data && password ? await unseal(box, password) : text } catch { return undefined }
}
const load = () => lines(existsSync(file) ? readFileSync(file, 'utf8') : '')
async function save({ refreshes, traffic }: History) {
  // Story lists are the bulk of it, so only the newest 40 keep theirs.
  const slim = refreshes.slice(0, 200).map((r, n) => { if (n < 40) return r; const { fresh: _f, wrote: _w, left: _l, unsure: _u, ...rest } = r; return rest })
  const text = JSON.stringify({ refreshes: slim, traffic })
  mkdirSync(folder, { recursive: true })
  writeFileSync(file, text + '\n')
  if (password) writeFileSync(site, JSON.stringify(await seal(text, password)) + '\n')
  else rmSync(site, { force: true })
}

/** Starts a line in the monitoring history. Earlier lines come from the live site. If the visits can't be read, the last ones stay, with the reason. */
export async function begin(r: Refresh, earlier: string | undefined, visits?: Traffic | { problem: string }) {
  const old = earlier === undefined ? load() : lines(await unlocked(earlier))
  const traffic = visits && 'at' in visits ? visits : visits ? { ...(old.traffic ?? { at: '', days: [], hours: [], pages: [], systems: [], browsers: [], places: [], from: [] }), problem: visits.problem } : old.traffic
  await save({ refreshes: [r, ...old.refreshes], traffic })
}
export async function add(more: Partial<Refresh>) {
  const { refreshes: [now, ...rest], traffic } = load()
  if (now) await save({ refreshes: [{ ...now, ...more }, ...rest], traffic })
}
