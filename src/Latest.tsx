import { useState } from 'react'
import type { LiveItem } from './content/live.ts'
import { ago, date } from './ago.ts'
import { Icon } from './icons/Icon.tsx'

const PICKS: { name: string; has: (i: LiveItem) => boolean }[] = [
  { name: 'All', has: () => true },
  { name: 'Security', has: (i) => i.kind === 'Vulnerability' || i.kind === 'Malware' || (i.kind !== 'Outage' && /breach|hack|vulnerab|exploit|malware|attack|security flaw|zero-day|ransomware/i.test(i.title)) },
  { name: 'Outages', has: (i) => i.kind === 'Outage' },
  { name: 'Releases', has: (i) => i.kind === 'Announcement' },
  { name: 'AI', has: (i) => /\b(ai|llms?|gpt\S*|openai|claude|anthropic|gemini|deepseek|mistral|models?)\b/i.test(i.title) },
  { name: 'News', has: (i) => i.kind === 'News' || i.kind === 'Discussion' },
]
const STEP = 10
export const pick = (name: string, live: LiveItem[]) => live.filter(PICKS.find((p) => p.name === name)!.has)

/** Every live story as a short list, so nothing is hidden below the top 5. */
export function Latest({ live, updated, onOpen }: { live: LiveItem[]; updated?: string; onOpen: (id: string) => void }) {
  const [name, setName] = useState('All')
  const [shown, setShown] = useState(STEP)
  const found = pick(name, live)
  return (
    <>
      <h2>Latest</h2>
      <p className="dim">{live.length} stories from the last 7 days{updated && `, updated ${ago(updated)}`}.</p>
      <div className="picks" role="group" aria-label="Show">
        {PICKS.filter((p) => live.some(p.has)).map((p) => (
          <button key={p.name} aria-pressed={p.name === name} onClick={() => { setName(p.name); setShown(STEP) }}>{p.name}</button>
        ))}
      </div>
      <ol className="rows">
        {found.slice(0, shown).map((i) => (
          <li key={i.id}>
            <button onClick={() => onOpen(i.id)}>
              <Icon id={i.icon} size={22} />
              <span>
                <strong>{i.title}</strong>
                <span className="dim">
                  {i.source}, {i.dayOnly ? date(i.at) : ago(i.at)}{i.ongoing ? <>, <span className="mark">still going</span></> : i.urgent && <>, <span className="mark">urgent if you use it</span></>}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      {found.length > shown && <button className="show" onClick={() => setShown(shown + STEP)}>Show {Math.min(STEP, found.length - shown)} more</button>}
    </>
  )
}
