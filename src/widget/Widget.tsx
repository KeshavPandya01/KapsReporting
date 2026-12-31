import { useCallback, useEffect, useRef, useState } from 'react'
import { Minus, Square, Volume2, X } from 'lucide-react'
import { ago, reported } from '../ago.ts'
import { topicOf } from '../art.ts'
import { Mark, NAME } from '../Brand.tsx'
import { brief, spoken } from '../brief.ts'
import { Cover, Kind, urgencyOf } from '../Cover.tsx'
import { load } from '../load.ts'
import type { Post } from '../post.ts'
import { shell } from './shell.ts'

const SITE = 'https://keshavpandya01.github.io/KapsReporting/'
const STALE = 10 * 60_000
type Top = { posts: Post[]; updated?: string; got: number }

/** Small and quiet until asked. Then it shows the day's most important stories, and reads them aloud if asked to. */
export function Widget() {
  const [open, setOpen] = useState(false)
  const [top, setTop] = useState<Top>()
  const [failed, setFailed] = useState(false)
  const [reading, setReading] = useState(-1) // the story being read, or -1
  const [busy, setBusy] = useState(false) // from asking for the voice until it ends
  const kept = useRef<Top>(undefined)
  const row = useRef<HTMLOListElement>(null)

  const fetchTop = useCallback(async () => {
    if (kept.current && Date.now() - kept.current.got < STALE) return kept.current
    setFailed(false)
    try {
      const { posts, items, updated } = await load(SITE)
      kept.current = { posts: brief(posts, items), updated, got: Date.now() }
      setTop(kept.current)
    } catch { setFailed(!kept.current) } // without a connection, the last list is still worth showing
    return kept.current
  }, [])

  const show = useCallback(async (aloud: boolean, wait = 0) => {
    shell('size', true)
    setOpen(true)
    if (aloud) setBusy(true)
    const asked = Date.now(), t = await fetchTop()
    if (!aloud) return
    const lines = t?.posts.length ? t.posts.map(spoken) : [t ? 'There is no news to read right now.' : 'I could not load the news. Check your internet connection.']
    shell('read', lines, Math.max(0, wait - (Date.now() - asked) / 1000))
  }, [fetchTop])

  const small = () => { shell('stop'); shell('size', false); setOpen(false) }

  useEffect(() => {
    window.widget = { show: (aloud, wait) => void show(aloud, wait), reading: (n) => { setReading(n); if (n < 0) setBusy(false) } }
    dispatchEvent(new Event('widget-ready'))
    return () => { delete window.widget }
  }, [show])
  useEffect(() => {
    if (!open) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') small() }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [open])
  useEffect(() => { row.current?.children[reading]?.scrollIntoView({ block: 'nearest' }) }, [reading])

  if (!open) return (
    <div className="pill pywebview-drag-region">
      <button className="tell" onClick={() => void show(false)}><Mark size={22} />Today’s top news</button>
      <button className="round" aria-label="Close the widget" title="Close the widget" onClick={() => shell('quit')}><X size={16} /></button>
    </div>
  )
  return (
    <div className="card">
      <header className="pywebview-drag-region"><h1><Mark size={20} />{NAME}</h1>
        <button className="round" aria-label="Make it small" title="Make it small (Esc)" onClick={small}><Minus size={18} /></button>
      </header>
      {failed && !top ? <div className="say" role="alert"><p>Couldn’t load the news. Check your internet connection.</p><button className="aloud" onClick={() => void show(false)}>Try again</button></div>
        : !top ? <div className="wait" role="status"><span className="hidden">Loading today’s news</span><i className="ghost big" />{[1, 2, 3, 4].map((n) => <i key={n} className="ghost" />)}</div>
        : !top.posts.length ? <p className="say">No stories from the last few days.</p>
        : <ol ref={row} aria-label="The most important stories today">{top.posts.map((p, n) => (
            <li key={p.id} className={n ? undefined : 'lead'} data-topic={topicOf(p)} aria-current={reading === n || undefined}>
              <button onClick={() => shell('story', p.id)} title="Open the full story">
                <Cover post={p} small={n > 0}>{!n && <Kind post={p} />}</Cover>
                <span className="words"><strong>{p.headline}</strong>
                  <span className="meta">{n > 0 && <span className="topic">{p.kind}{(p.urgency === 'act-now' || p.ongoing) && `, ${urgencyOf(p)}`}</span>}<span>{reported(p)}</span></span>
                </span>
              </button>
            </li>))}</ol>}
      {top && top.posts.length > 0 && <footer>
        <button className="aloud" onClick={() => { if (busy) shell('stop'); else void show(true) }}>{busy ? <><Square size={15} fill="currentColor" />Stop</> : <><Volume2 size={18} />Read aloud</>}</button>
        {top.updated && <span className="dim">Updated {ago(top.updated)}</span>}
      </footer>}
    </div>
  )
}
