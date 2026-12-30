export type Refresh = {
  at: string
  /** What started it: timer, schedule, workflow_dispatch, push, or a computer. */
  by: string
  stories: number
  sources: number
  failed: string[]
  written?: number
  skipped?: number
  short?: number
  waiting?: number
  tokens?: number
  stopped?: string
  /** The GitHub run that made it. */
  run?: { id: number; number: number }
  /** Which stories it brought in, and what the writer did. Kept for the newest refreshes only. */
  fresh?: Line[]
  wrote?: Line[]
  left?: Line[]
  unsure?: Line[]
}
export type Named = { name: string; count: number }
/** Visits in the last 7 days, read from GoatCounter at each refresh. */
export type Traffic = {
  at: string; days: { day: string; count: number }[]
  /** Visits by hour of the day, all days together. */
  hours: number[]
  pages: { path: string; title: string; event: boolean; count: number }[]
  /** Different devices, counted by the devices themselves. */
  people?: { days: { day: string; count: number; fresh: number }[]; week: number; ever: number }
  systems: Named[]; browsers: Named[]; places: Named[]; from: Named[]; problem?: string
}
export type History = { refreshes: Refresh[]; traffic?: Traffic }
export type Line = { id?: string; title: string; why?: string }
export type Run = { id: number; path?: string; run_number: number; event: string; status: string; conclusion: string | null; created_at: string; html_url: string; actor?: { login: string } }
export type Row = { at: string; by: string; run?: Run; refresh?: Refresh; result: string; bad?: boolean }

/** Every GitHub run beside what it produced, newest first. */
export function rows(list: Refresh[], runs: Run[]): Row[] {
  runs = runs.filter((r) => !r.path?.endsWith('timer.yml')) // the timer only waits; it brings no stories
  const by = new Map(runs.map((r) => [r.id, r]))
  const first = list.filter((r) => r.run).at(-1)?.at // before this, refreshes didn't note their run
  const seen = new Set(list.map((r) => r.run?.id))
  const said = (r: Refresh) => [r.fresh && `${r.fresh.length} new ${r.fresh.length === 1 ? 'story' : 'stories'}`, r.written !== undefined && `${r.written} ${r.written === 1 ? 'breakdown' : 'breakdowns'}`].filter(Boolean).join(', ') || 'Refreshed'
  return [
    ...list.map((r): Row => { const run = r.run && by.get(r.run.id), bad = run?.conclusion === 'failure'; return { at: r.at, by: r.by, run, refresh: r, result: bad ? 'Failed before going online' : said(r), bad } }),
    ...runs.filter((r) => first && r.created_at >= first && !seen.has(r.id)).map((r): Row => ({
      at: r.created_at, by: r.actor?.login === 'github-actions[bot]' ? 'timer' : r.event, run: r, bad: r.conclusion === 'failure',
      result: r.status !== 'completed' ? 'Running now' : r.conclusion === 'success' ? 'Checked, not due yet' : r.conclusion === 'failure' ? 'Failed' : 'Stopped',
    })),
  ].sort((a, b) => b.at.localeCompare(a.at))
}
export type Problem = { what: string; todo: string }
const hours = (ms: number) => ms / 3_600_000

/** Everything that needs a person, worst first. An empty list means all is well. */
export function problems(list: Refresh[], updated: string | undefined, failedRuns: number, now = Date.now()): Problem[] {
  const out: Problem[] = [], last = list[0]
  const age = updated ? hours(now - Date.parse(updated)) : Infinity
  if (age > 3) out.push({ what: updated ? `The news is ${Math.floor(age)} hours old. It should be under 2.` : 'The news file could not be read.', todo: 'Open the workflow page and choose Run workflow.' })
  if (failedRuns) out.push({ what: failedRuns === 1 ? '1 refresh failed in the last day.' : `${failedRuns} refreshes failed in the last day.`, todo: 'Open the workflow page and look at the red run.' })
  const stop = list.find((r) => r.tokens !== undefined || r.stopped)
  if (stop?.stopped) out.push({ what: `Claude stopped early: ${stop.stopped}`, todo: 'Usually the plan’s limit. If it says the token is invalid, make a new one.' })
  // One missed source is normal. The same one missing three times in a row is broken.
  const [a, b, c] = list
  const broken = a && b && c ? a.failed.map((f) => f.split(':')[0]!).filter((n) => [b, c].every((r) => r.failed.some((f) => f.startsWith(`${n}:`)))) : []
  if (broken.length) out.push({ what: `Not readable three times in a row: ${broken.join(', ')}.`, todo: 'It may have moved, or it may be blocking GitHub. The other sources still work.' })
  if (last && last.stories < 40) out.push({ what: `Only ${last.stories} reports came in.`, todo: 'Check which sources failed below.' })
  return out
}
