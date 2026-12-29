import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Edition, Story } from './content/schema.ts'
import { Article } from './Article.tsx'
import { Feed, goTo } from './Feed.tsx'

declare global { interface Window { __EDITION__?: Edition } }

async function load(): Promise<Edition> {
  if (window.__EDITION__) return window.__EDITION__
  const get = async (file: string) => {
    const r = await fetch(`${import.meta.env.BASE_URL}content/${file}`)
    if (!r.ok) throw new Error(`${file}: ${r.status}`)
    return r.json()
  }
  const { latest } = await get('index.json')
  return get(`${latest}.json`)
}

const day = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
    .format(new Date(`${iso}T00:00:00Z`)).replace(',', '')

const inHash = () => decodeURIComponent(location.hash.slice(1))

export function App() {
  const [edition, setEdition] = useState<Edition>()
  const [failed, setFailed] = useState(false)
  const [seen, setSeen] = useState(0)
  const [openId, setOpenId] = useState(inHash)
  const [shown, setShown] = useState<Story>() // stays while the page slides away
  const page = useRef<HTMLDivElement>(null)
  const feed = useRef<HTMLElement>(null)
  const cameFromFeed = useRef(false)

  const fetchEdition = useCallback(() => {
    setFailed(false)
    load().then(setEdition, () => setFailed(true))
  }, [])
  useEffect(fetchEdition, [fetchEdition])

  // The open story lives in the address, so the phone's back button closes it.
  useEffect(() => {
    const read = () => setOpenId(inHash())
    addEventListener('hashchange', read)
    return () => removeEventListener('hashchange', read)
  }, [])

  const story = edition?.stories.find((s) => s.id === openId)
  if (story && story !== shown) setShown(story)
  const wasOpen = useRef<string>(undefined)
  useEffect(() => {
    if (story) {
      page.current!.scrollTop = 0
      page.current!.focus({ preventScroll: true })
    } else if (wasOpen.current) document.getElementById(`open-${wasOpen.current}`)?.focus({ preventScroll: true })
    wasOpen.current = story?.id
  }, [story])

  const open = useCallback((id: string) => { cameFromFeed.current = true; location.hash = id }, [])
  const close = useCallback(() => {
    if (cameFromFeed.current) { cameFromFeed.current = false; history.back() } else location.hash = 'today'
  }, [])
  useEffect(() => {
    if (!story) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [story, close])

  if (!edition) {
    return (
      <div className="wait-screen" role="status">
        {failed ? (
          <>
            <h1>Today’s news didn’t load.</h1>
            <p>Check your connection, then try again.</p>
            <button className="more" onClick={fetchEdition}>Try again</button>
          </>
        ) : <p className="dim slow">Loading today’s news</p>}
      </div>
    )
  }

  const total = edition.stories.length
  return (
    <>
      <header className="bar" style={{ '--p': Math.min(1, seen / total) } as CSSProperties}>
        {seen === 0
          ? <span>{day(edition.date)}{edition.sample && ', sample'}</span>
          : <button onClick={() => goTo(feed.current!, 0)}>Headlines</button>}
        <span className="count">{seen === 0 ? `${total} stories` : seen <= total ? `${seen}/${total}` : 'done'}</span>
      </header>
      <Feed edition={edition} covered={!!story} root={feed} seen={seen} onSeen={setSeen} onOpen={open} />
      <div className={story ? 'page open' : 'page'} ref={page} role="dialog" aria-modal="true" aria-label="Breakdown" tabIndex={-1}>
        <div className="back"><button onClick={close}>Back to today</button></div>
        {shown && <Article story={shown} />}
      </div>
    </>
  )
}
