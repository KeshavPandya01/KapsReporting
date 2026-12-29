import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Edition, Written } from './content/schema.ts'
import type { Live } from './content/live.ts'
import { find, toPosts, type Post } from './post.ts'
import { useSaved } from './saved.ts'
import { Article } from './Article.tsx'
import { Feed, goTo } from './Feed.tsx'

type Raw = { editions: Edition[]; live?: Live; written?: Written[] }
declare global { interface Window { __NEWS__?: Raw } }

type News = { posts: Post[]; updated?: string }
const REFRESH = 10 * 60_000
const WEEK = 7 * 86_400_000

async function get(file: string) {
  const r = await fetch(`${import.meta.env.BASE_URL}content/${file}`)
  if (!r.ok) throw new Error(`${file}: ${r.status}`)
  return r.json()
}
const editions = (days: string[]) => Promise.all(days.map((d) => get(`${d}.json`) as Promise<Edition>))
const breakdowns = (): Promise<Written[]> => get('written.json').then((w) => w.items, () => [])
async function load(): Promise<News> {
  if (window.__NEWS__) return { posts: toPosts(window.__NEWS__.editions, window.__NEWS__.live?.items ?? [], window.__NEWS__.written), updated: window.__NEWS__.live?.updated }
  const { days } = await get('index.json') as { days: string[] }
  // The written stories still work if the automatic part can't be read.
  const [byHand, live, written] = await Promise.all([editions(days.filter((d, n) => n === 0 || Date.now() - Date.parse(d) < WEEK)), get('live.json').catch(() => undefined) as Promise<Live | undefined>, breakdowns()])
  return { posts: toPosts(byHand, live?.items ?? [], written), updated: live?.updated }
}
/** Shared links outlive the feed, so older stories are kept in files of their own. */
async function loadOlder(): Promise<Post[]> {
  if (window.__NEWS__) return []
  const { days } = await get('index.json') as { days: string[] }
  const [byHand, older, written] = await Promise.all([editions(days), get('older.json').catch(() => undefined) as Promise<Live | undefined>, breakdowns()])
  return toPosts(byHand, older?.items ?? [], written)
}

const today = () => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date()).replace(',', '')

const inHash = () => { try { return decodeURIComponent(location.hash.slice(1)) } catch { return '' } }

export function App() {
  const [news, setNews] = useState<News>()
  const [older, setOlder] = useState<Post[]>()
  const saved = useSaved()
  const [failed, setFailed] = useState(false)
  const [seen, setSeen] = useState(0)
  const [openId, setOpenId] = useState(inHash)
  const [shown, setShown] = useState<Post>() // stays while the page slides away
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

  const wanted = openId === 'today' ? '' : openId
  const story = news && wanted ? find(news.posts, wanted) ?? find(saved, wanted) ?? find(older ?? [], wanted) : undefined
  const missing = !!news && !!wanted && !story
  useEffect(() => { if (missing && !older) loadOlder().then(setOlder, () => setOlder([])) }, [missing, older])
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

  if (!news) {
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

  const total = news.posts.length
  return (
    <>
      <header className="bar" style={{ '--p': Math.min(1, seen / total) } as CSSProperties}>
        {seen === 0
          ? <span>{today()}</span>
          : <button onClick={() => goTo(feed.current!, 0)}>Headlines</button>}
        <span className="count">{seen === 0 ? `${total} stories` : seen <= total ? `${seen}/${total}` : 'done'}</span>
      </header>
      <Feed posts={news.posts} updated={news.updated} covered={!!story} root={feed} seen={seen} onSeen={setSeen} onOpen={open} />
      {missing && older && <p className="gone" role="status">That story is no longer available. <button onClick={close}>OK</button></p>}
      <div className={story ? 'page open' : 'page'} ref={page} role="dialog" aria-modal="true" aria-label="Breakdown" tabIndex={-1}>
        <div className="back"><button onClick={close}>Back</button></div>
        {shown && <Article key={shown.id} post={shown} posts={news.posts} onOpen={open} />}
      </div>
    </>
  )
}
