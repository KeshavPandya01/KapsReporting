import { useDeferredValue, useState } from 'react'
import { Search } from 'lucide-react'
import { whenOf, type Post } from './post.ts'
import { ago } from './ago.ts'
import { useSaved } from './saved.ts'
import { search } from './search.ts'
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

/** Every story in the same short form: what happened, what was affected, when. Home, Search and Saved all use it. */
export function Headlines({ view, here, active, posts, updated, onOpen }: { view: 'home' | 'search' | 'saved'; here: boolean; active: boolean; posts: Post[]; updated?: string; onOpen: (id: string) => void }) {
  const [name, setName] = useState('All')
  const [shown, setShown] = useState(STEP)
  const saved = useSaved()
  const [typed, setTyped] = useState('')
  const [today, setToday] = useState(false)
  const query = useDeferredValue(typed.trim())
  const fresh = (list: Post[]) => list.filter((p) => Date.now() - Date.parse(p.at) < 86_400_000)
  const matches = view === 'saved' ? saved : view === 'search' ? search(posts, query) : pick(name, posts)
  const found = today ? fresh(matches) : matches
  const again = () => setShown(STEP)
  const day = <button aria-pressed={today} onClick={() => { setToday(!today); again() }}>24 hours</button>
  return (
    <main className={here ? 'view here' : 'view'} id={view} inert={!active} aria-label={{ home: 'Home', search: 'Search', saved: 'Saved' }[view]}>
     <div className="headlines">
      {view === 'home' && <>
        <p className="dim">{posts.length} stories from the last 7 days{updated && `, updated ${ago(updated)}`}.</p>
        <div className="picks" role="group" aria-label="Show">
          {day}
          {PICKS.filter((p) => posts.some(p.has)).map(({ name: n }) => <button key={n} aria-pressed={n === name} onClick={() => { setName(n); again() }}>{n}</button>)}
        </div>
      </>}
      {view === 'search' && <>
        <div className="search">
          <Search size={18} aria-hidden="true" />
          <input type="search" value={typed} onChange={(e) => { setTyped(e.target.value); again() }} placeholder="Search the news" aria-label="Search the news" enterKeyHint="search" autoComplete="off"
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
        </div>
        <div className="picks" role="group" aria-label="Show">{day}</div>
      </>}
      {view === 'saved' && <h2>Saved</h2>}
      {(query || today) && <p className="dim" role="status">{found.length === 1 ? '1 story' : `${found.length || 'No'} stories`}{query && ` about “${query}”`}{today && ' in the last 24 hours'}.</p>}
      {today && !found.length && matches.length > 0 && <button className="show" onClick={() => setToday(false)}>See {matches.length} from the last 7 days</button>}
      {view === 'saved' && !saved.length && <p className="empty">Nothing saved yet. Tap Save on a story to keep it here. Saved stories stay on this device.</p>}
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
     </div>
    </main>
  )
}
