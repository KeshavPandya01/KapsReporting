import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import type { Refresh } from '../../src/monitor/health.ts'

const file = new URL('../../public/content/status.json', import.meta.url)
/** Reads a saved history. Anything unreadable counts as empty: monitoring must never stop the news. */
export function lines(text: string | undefined): Refresh[] {
  try { const x = JSON.parse(text ?? '').refreshes; return Array.isArray(x) ? x : [] } catch { return [] }
}
const load = () => (existsSync(file) ? lines(readFileSync(file, 'utf8')) : [])
const save = (list: Refresh[]) => writeFileSync(file, JSON.stringify({ refreshes: list.slice(0, 200) }) + '\n')

/** Starts a line in the monitoring history. Earlier lines come from the live site. */
export function begin(r: Refresh, earlier: string | undefined) {
  save([r, ...(earlier === undefined ? load() : lines(earlier))])
}
export function add(more: Partial<Refresh>) {
  const [now, ...old] = load()
  if (now) save([{ ...now, ...more }, ...old])
}
