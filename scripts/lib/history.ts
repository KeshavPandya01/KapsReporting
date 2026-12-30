import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import type { Refresh } from '../../src/monitor/health.ts'
import { seal, unseal } from '../../src/monitor/lock.ts'

// The readable copy stays on this machine. Only a locked copy goes on the site, and none at all without a password.
const folder = new URL('../../inbox/', import.meta.url), file = new URL('status.json', folder)
const site = new URL('../../public/content/status.json', import.meta.url)
const password = process.env.MONITOR_PASSWORD ?? ''

/** Reads a saved history. Anything unreadable counts as empty: monitoring must never stop the news. */
export function lines(text: string | undefined): Refresh[] {
  try { const x = JSON.parse(text ?? '').refreshes; return Array.isArray(x) ? x : [] } catch { return [] }
}
async function unlocked(text: string): Promise<string | undefined> {
  try { const box = JSON.parse(text); return box.data && password ? await unseal(box, password) : text } catch { return undefined }
}
const load = () => (existsSync(file) ? lines(readFileSync(file, 'utf8')) : [])
async function save(list: Refresh[]) {
  // Story lists are the bulk of it, so only the newest 40 keep theirs.
  const slim = list.slice(0, 200).map((r, n) => { if (n < 40) return r; const { fresh: _f, wrote: _w, left: _l, unsure: _u, ...rest } = r; return rest })
  const text = JSON.stringify({ refreshes: slim })
  mkdirSync(folder, { recursive: true })
  writeFileSync(file, text + '\n')
  if (password) writeFileSync(site, JSON.stringify(await seal(text, password)) + '\n')
  else rmSync(site, { force: true })
}

/** Starts a line in the monitoring history. Earlier lines come from the live site. */
export async function begin(r: Refresh, earlier: string | undefined) {
  await save([r, ...(earlier === undefined ? load() : lines(await unlocked(earlier)))])
}
export async function add(more: Partial<Refresh>) {
  const [now, ...old] = load()
  if (now) await save([{ ...now, ...more }, ...old])
}
