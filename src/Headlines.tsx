import { useDeferredValue, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { Search, SlidersHorizontal } from 'lucide-react'
import type { Post } from './post.ts'
import { calm } from './calm.ts'
import { ago, reported } from './ago.ts'
import { useSaved } from './saved.ts'
import { search } from './search.ts'
import { soundsLikeAI, soundsLikeSecurity, topicOf } from './art.ts'
import { Cover, Kind, urgencyOf } from './Cover.tsx'
import { forYou, hasPicks, useTaste } from './taste.ts'

const PICKS: { name: string; has: (p: Post) => boolean }[] = [
  { name: 'All', has: () => true },
  { name: 'Security', has: (p) => /^(Breach|Vulnerability|Malware|Privacy)$/.test(p.kind) || (p.kind !== 'Outage' && soundsLikeSecurity(p.headline)) },
  { name: 'Outages', has: (p) => p.kind === 'Outage' },
  { name: 'Releases', has: (p) => /^(Release|Tool update|Language update|AI launch)$/.test(p.kind) },
  { name: 'AI', has: (p) => soundsLikeAI(p.headline) },
]
export const pick = (name: string, posts: Post[]) => posts.filter(PICKS.find((p) => p.name === name)!.has)
const STEP = 12
const MINE = 'For you'

/** Every story in the same short form: what happened, what was affected, when. The newest one on Home gets a large cover. */
function Row({ post: p, lead, onOpen }: { post: Post; lead: boolean; onOpen: (id: string) => void }) {
  return (
    <li className={lead ? 'lead' : undefined}>
      <button onClick={() => onOpen(p.id)}>
        <Cover post={p} small={!lead}>{lead && <Kind post={p} />}</Cover>
        <span className="words">
          <strong>{p.headline}</strong>
          <span className="who">{p.affected}</span>
          <span className="meta">
            {!lead && <span className="topic" data-topic={topicOf(p)}>{p.kind}{p.urgency === 'act-now' && `, ${urgencyOf(p)}`}</span>}
            <span>{reported(p)}</span>
          </span>
        </span>
      </button>
    </li>
  )
}

/** Home, Search and Saved all use this list. */
export function Headlines({ view, here, active, posts, updated, onOpen, onPicks }: { view: 'home' | 'search' | 'saved'; here: boolean; active: boolean; posts: Post[]; updated?: string; onOpen: (id: string) => void; onPicks?: () => void }) {
  const [shown, setShown] = useState(STEP)
  const taste = useTaste(), picked = hasPicks(taste)
  const [chosen, setName] = useState<string>() // until the reader taps a filter, their own picks come first
  const name = chosen === MINE && !picked ? 'All' : chosen ?? (picked ? MINE : 'All')
  const [was, setWas] = useState(taste)
  if (was !== taste) { setWas(taste); setName(undefined); setShown(STEP) } // new picks show their own feed
  const mine = useMemo(() => posts.filter(forYou(taste)), [posts, taste])
  const saved = useSaved()
  const [typed, setTyped] = useState('')
  const [today, setToday] = useState(false)
  const query = useDeferredValue(typed.trim())
  const fresh = (list: Post[]) => list.filter((p) => Date.now() - Date.parse(p.at) < 86_400_000)
  const matches = view === 'saved' ? saved : view === 'search' ? search(posts, query) : name === MINE ? mine : pick(name, posts)
  const found = today ? fresh(matches) : matches
  const box = useRef<HTMLElement>(null)
  const more = useRef<HTMLButtonElement>(null)
  // The filters leave while you read down the list, and return as soon as you scroll up.
  const [away, setAway] = useState(false)
  const last = useRef(0)
  const scrolled = () => {
    const y = Math.max(0, box.current!.scrollTop)
    if (Math.abs(y - last.current) < 8) return
    setAway(y > last.current && y > 120)
    last.current = y
  }
  // A new choice always starts from its first story.
  const again = () => { setShown(STEP); setAway(false); last.current = 0; box.current!.scrollTop = 0 }
  const choose = (e: MouseEvent<HTMLButtonElement>, change: () => void) => {
    const row = e.currentTarget.parentElement!, b = e.currentTarget
    row.scrollTo({ left: b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2, behavior: calm() ? 'auto' : 'smooth' })
    change(); again()
  }
  // Loads more before the end comes into sight. The button stays for keyboards and screen readers.
  const left = found.length - shown
  useEffect(() => {
    if (!more.current) return
    const o = new IntersectionObserver(([e]) => { if (e!.isIntersecting) setShown((n) => n + STEP) }, { root: box.current, rootMargin: '0px 0px 500px' })
    o.observe(more.current)
    return () => o.disconnect()
  }, [left])
  const day = <button aria-pressed={today} onClick={(e) => choose(e, () => setToday(!today))}>24 hours</button>
  return (
    <main ref={box} onScroll={scrolled} className={here ? 'view here' : 'view'} id={view} inert={!active} aria-label={{ home: 'Home', search: 'Search', saved: 'Saved' }[view]}>
     <div className="headlines">
      {view === 'home' && <>
        <div className="intro"><p className="dim">{name === MINE ? `${mine.length} for you, of ${posts.length} in 7 days` : `${posts.length} stories in 7 days`}{updated && `, updated ${ago(updated)}`}.</p>
          <button onClick={onPicks}><SlidersHorizontal size={16} aria-hidden="true" />{picked ? 'Your picks' : 'Pick topics'}</button></div>
        <div className={away ? 'tools away' : 'tools'}><div className="picks" role="group" aria-label="Show">
          {picked && <button aria-pressed={name === MINE} onClick={(e) => choose(e, () => setName(MINE))}>{MINE}</button>}
          {day}
          {PICKS.filter((p) => posts.some(p.has)).map(({ name: n }) => <button key={n} aria-pressed={n === name} onClick={(e) => choose(e, () => setName(n))}>{n}</button>)}
        </div></div>
      </>}
      {view === 'search' && <div className={away ? 'tools away' : 'tools'}>
        <div className="search">
          <Search size={18} aria-hidden="true" />
          <input type="search" value={typed} onChange={(e) => { setTyped(e.target.value); again() }} placeholder="Search the news" aria-label="Search the news" enterKeyHint="search" autoComplete="off"
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
        </div>
        <div className="picks" role="group" aria-label="Show">{day}</div>
      </div>}
      {view === 'saved' && <h2 className="title">Saved</h2>}
      {(query || today) && <p className="dim" role="status">{found.length === 1 ? '1 story' : `${found.length || 'No'} stories`}{query && ` about “${query}”`}{today && ' in the last 24 hours'}.</p>}
      {today && !found.length && matches.length > 0 && <button className="show" onClick={() => setToday(false)}>See {matches.length} from the last 7 days</button>}
      {view === 'saved' && !saved.length && <p className="empty">Nothing saved yet. Tap Save on a story to keep it here. Saved stories stay on this device.</p>}
      {name === MINE && view === 'home' && !today && !mine.length && <p className="empty">Nothing about your picks in the last 7 days. Everything else is under All.</p>}
      <ol>
        {found.slice(0, shown).map((p, n) => <Row key={p.id} post={p} lead={view === 'home' && n === 0} onOpen={onOpen} />)}
      </ol>
      {left > 0 && <button ref={more} className="show" onClick={() => setShown(shown + STEP)}>Show {Math.min(STEP, left)} more</button>}
     </div>
    </main>
  )
}
