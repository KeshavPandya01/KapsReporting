import { useState } from 'react'
import { whenOf, type Post } from './post.ts'
import { ago } from './ago.ts'
import { useSaved } from './saved.ts'
import { Icon } from './icons/Icon.tsx'

const PICKS: { name: string; has: (p: Post) => boolean }[] = [
  { name: 'All', has: () => true },
  { name: 'Security', has: (p) => /^(Breach|Vulnerability|Malware|Privacy)$/.test(p.kind) || (p.kind !== 'Outage' && /breach|hack|vulnerab|exploit|malware|attack|security flaw|zero-day|ransomware/i.test(p.headline)) },
  { name: 'Outages', has: (p) => p.kind === 'Outage' },
  { name: 'Releases', has: (p) => /^(Release|Tool update|Language update|AI launch)$/.test(p.kind) },
  { name: 'AI', has: (p) => /\b(ai|llms?|gpt\S*|openai|claude|anthropic|gemini|deepseek|mistral|models?)\b/i.test(p.headline) },
]
export const pick = (name: string, posts: Post[]) => posts.filter(PICKS.find((p) => p.name === name)!.has)
const STEP = 12

/** Every story in the same short form: what happened, what was affected, when. */
export function Headlines({ posts, updated, onOpen }: { posts: Post[]; updated?: string; onOpen: (id: string) => void }) {
  const [name, setName] = useState('All')
  const [shown, setShown] = useState(STEP)
  const saved = useSaved()
  const found = name === 'Saved' ? saved : pick(name, posts)
  return (
    <section className="headlines">
      <h1>Headlines</h1>
      <p className="dim">{posts.length} stories from the last 7 days{updated && `, updated ${ago(updated)}`}.</p>
      <div className="picks" role="group" aria-label="Show">
        {[...PICKS.filter((p) => posts.some(p.has)).map((p) => p.name), 'Saved'].map((n) => (
          <button key={n} aria-pressed={n === name} onClick={() => { setName(n); setShown(STEP) }}>{n}{n === 'Saved' && saved.length > 0 && ` ${saved.length}`}</button>
        ))}
      </div>
      {name === 'Saved' && !saved.length && <p className="empty">Nothing saved yet. Tap Save on a story to keep it here. Saved stories stay on this device.</p>}
      <ol>
        {found.slice(0, shown).map((p) => (
          <li key={p.id}>
            <button onClick={() => onOpen(p.id)}>
              <Icon id={p.icons[0]!} size={24} />
              <span>
                <strong>{p.headline}</strong>
                <span className="fact"><i>Affected</i> <span>{p.affected}</span></span>
                <span className="fact"><i>When</i> <span>{whenOf(p)}{p.urgency === 'act-now' && <>, <span className="mark">{p.ongoing ? 'still going' : 'act now'}</span></>}</span></span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      {found.length > shown && <button className="show" onClick={() => setShown(shown + STEP)}>Show {Math.min(STEP, found.length - shown)} more</button>}
    </section>
  )
}
