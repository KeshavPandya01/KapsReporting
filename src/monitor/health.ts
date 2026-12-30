export type Refresh = {
  at: string
  /** What started it: schedule, workflow_dispatch, push, or a computer. */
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
  if (broken.length) out.push({ what: `Not readable three times in a row: ${broken.join(', ')}.`, todo: 'The source may have moved.' })
  if (last && last.stories < 40) out.push({ what: `Only ${last.stories} reports came in.`, todo: 'Check which sources failed below.' })
  return out
}
