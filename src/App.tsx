import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Edition, Story } from './content/schema.ts'
import type { Live, LiveItem } from './content/live.ts'
import { Article } from './Article.tsx'
import { Feed, goTo } from './Feed.tsx'
import { LiveArticle } from './LiveArticle.tsx'

declare global { interface Window { __EDITION__?: Edition; __LIVE__?: Live } }

type News = { edition: Edition; updated?: string; live: LiveItem[] }
const REFRESH = 10 * 60_000

async function get(file: string) {
  const r = await fetch(`${import.meta.env.BASE_URL}content/${file}`)
  if (!r.ok) throw new Error(`${file}: ${r.status}`)
  return r.json()
}
async function load(): Promise<News> {
  const edition: Edition = window.__EDITION__ ?? await get(`${(await get('index.json')).latest}.json`)
  // The written stories still work if the live part can't be read.
  const live: Live | undefined = window.__LIVE__ ?? await get('live.json').catch(() => undefined)
  const covered = new Set(edition.stories.flatMap((s) => s.sources.map((x) => x.url)))
  return { edition, updated: live?.updated, live: (live?.items ?? []).filter((i) => !covered.has(i.url)) }
}

const day = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
    .format(new Date(`${iso}T00:00:00Z`)).replace(',', '')

const inHash = () => { try { return decodeURIComponent(location.hash.slice(1)) } catch { return '' } }

export function App() {
  const [news, setNews] = useState<News>()
  const edition = news?.edition
  const [failed, setFailed] = useState(false)
  const [seen, setSeen] = useState(0)
  const [openId, setOpenId] = useState(inHash)
  const [shown, setShown] = useState<Story | LiveItem>() // stays while the page slides away
  const page = useRef<HTMLDivElement>(null)
  const feed = useRef<HTMLElement>(null)
  const cameFromFeed = useRef(false)

  const fetchEdition = useCallback(() => {
    setFailed(false)
    load().then(setNews, () => setFailed(true))
  }, [])
  useEffect(fetchEdition, [fetchEdition])

  // Refreshes quietly, but only on the first screen, so a story never moves while someone reads it.
  const idle = seen === 0 && !!news
  useEffect(() => {
    if (!idle) return
    let last = Date.now()
    const refresh = () => {
      if (document.hidden || Date.now() - last < REFRESH) return
      last = Date.now()
      load().then(setNews, () => { /* keep what we have */ })
    }
    const timer = setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh) }
  }, [idle])

  // The open story lives in the address, so the phone's back button closes it.
  useEffect(() => {
    const read = () => setOpenId(inHash())
    addEventListener('hashchange', read)
    return () => removeEventListener('hashchange', read)
  }, [])

  const story: Story | LiveItem | undefined = edition?.stories.find((s) => s.id === openId) ?? news?.live.find((i) => i.id === openId)
  if (story && story !== shown) setShown(story)
  const opener = useRef<Element | null>(null)
  useEffect(() => {
    if (story) {
      page.current!.scrollTop = 0
      page.current!.focus({ preventScroll: true })
    } else if (opener.current instanceof HTMLElement) opener.current.focus({ preventScroll: true })
  }, [story])

  const open = useCallback((id: string) => { 
    if (!inHash() || inHash() === 'today') opener.current = document.activeElement
    cameFromFeed.current = true
    location.hash = encodeURIComponent(id)
  }, [])
  const close = useCallback(() => {
    if (cameFromFeed.current) { cameFromFeed.current = false; history.back() } else location.hash = 'today'
  }, [])
  useEffect(() => {
    if (!story) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [story, close])

  if (!news || !edition) {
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
        <span className="count">{seen === 0 ? `Top ${total}` : seen <= total ? `${seen}/${total}` : 'latest'}</span>
      </header>
      <Feed edition={edition} live={news.live} updated={news.updated} covered={!!story} root={feed} seen={seen} onSeen={setSeen} onOpen={open} />
      <div className={story ? 'page open' : 'page'} ref={page} role="dialog" aria-modal="true" aria-label="Breakdown" tabIndex={-1}>
        <div className="back"><button onClick={close}>Back</button></div>
        {shown && ('steps' in shown ? <Article story={shown} /> : <LiveArticle key={shown.id} item={shown} news={news} onOpen={open} />)}
      </div>
    </>
  )
}
