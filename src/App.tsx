import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ArrowLeft } from 'lucide-react'
import type { Edition, Written } from './content/schema.ts'
import type { Live } from './content/live.ts'
import { find, toPosts, type Post } from './post.ts'
import { useSaved } from './saved.ts'
import { markSeen, unseen } from './seen.ts'
import { Article } from './Article.tsx'
import { Feed } from './Feed.tsx'
import { Headlines } from './Headlines.tsx'
import { count } from './count.ts'
import { calm } from './calm.ts'
import { Mark, NAME } from './Brand.tsx'
import { Tabs, TABS, type Tab } from './Tabs.tsx'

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

const tabOf = (hash: string): Tab | undefined => (!hash || hash === 'today' ? 'home' : TABS.find((t) => t === hash))

/** The shape of Home, so nothing jumps when the news arrives. */
const Loading = () => (
  <>
    <div className="bar"><h1><span><Mark />{NAME}</span></h1></div>
    <p className="hidden">Loading today’s news</p>
    <i className="ghost big" /><i className="ghost" /><i className="ghost short" />
    {[1, 2, 3].map((n) => <div key={n}><span><i className="ghost" /><i className="ghost short" /></span><i className="ghost thumb" /></div>)}
  </>
)

export function App() {
  const [news, setNews] = useState<News>()
  const [older, setOlder] = useState<Post[]>()
  const saved = useSaved()
  const [failed, setFailed] = useState(false)
  const [seen, setSeen] = useState(0)
  // Browse shows only new stories. Its list is fixed until the next refresh, so nothing vanishes while someone swipes.
  const [round, setRound] = useState({ n: 0, all: false })
  const fresh = useMemo(() => (!news ? [] : round.all ? news.posts : unseen(news.posts)), [news, round])
  const [openId, setOpenId] = useState(inHash)
  const [tab, setTab] = useState<Tab>(() => tabOf(inHash()) ?? 'home') // a story opens over the tab it was picked from
  if (tabOf(openId) && tabOf(openId) !== tab) setTab(tabOf(openId)!)
  const [shown, setShown] = useState<Post>() // stays while the page slides away
  const page = useRef<HTMLDivElement>(null)
  const feed = useRef<HTMLElement>(null)
  const cameFromFeed = useRef(false)

  const newRound = useCallback((all = false) => { setRound((r) => ({ n: r.n + 1, all })); setSeen(0) }, [])
  const fetchEdition = useCallback(() => {
    setFailed(false)
    load().then(setNews, () => setFailed(true))
  }, [])
  useEffect(fetchEdition, [fetchEdition])

  const wanted = tabOf(openId) ? '' : openId
  // Refreshes quietly, but never while someone is swiping or reading, so a story doesn't move under them.
  const idle = tab !== 'browse' && !wanted && !!news
  useEffect(() => {
    if (!idle) return
    let last = Date.now()
    const refresh = () => {
      if (document.hidden || Date.now() - last < REFRESH) return
      last = Date.now()
      load().then((n) => { setNews(n); newRound() }, () => { /* keep what we have */ })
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

  const story = news && wanted ? find(news.posts, wanted) ?? find(saved, wanted) ?? find(older ?? [], wanted) : undefined
  const missing = !!news && !!wanted && !story
  useEffect(() => { if (missing && !older) loadOlder().then(setOlder, () => setOlder([])) }, [missing, older])
  if (story && story !== shown) setShown(story)
  const reading = story?.id
  useEffect(() => { if (!openId || !wanted) count(`/${tab}`, tab) }, [tab, !!wanted])
  useEffect(() => { if (story) { markSeen(story); count(`/story/${story.id}`, story.headline) } }, [reading])
  useEffect(() => { if (failed) count('news-did-not-load', undefined, true) }, [failed])
  useEffect(() => { if (seen === 9 || seen === 24) count(`browsed-${seen + 1}-stories`, undefined, true) }, [seen])
  const opener = useRef<Element | null>(null)
  useEffect(() => {
    if (story) {
      page.current!.scrollTop = 0
      page.current!.focus({ preventScroll: true })
    } else if (opener.current instanceof HTMLElement) opener.current.focus({ preventScroll: true })
  }, [story])

  const open = useCallback((id: string) => { 
    if (tabOf(inHash())) opener.current = document.activeElement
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
      <div className={failed ? 'wait-screen' : 'loading'} role="status">
        {failed ? (
          <>
            <h1>Today’s news didn’t load.</h1>
            <p>Check your connection, then try again.</p>
            <button className="more" onClick={fetchEdition}>Try again</button>
          </>
        ) : <Loading />}
      </div>
    )
  }

  const go = (t: Tab) => {
    if (t === 'browse' && (t === tab || seen === 0)) newRound() // tapping it again asks for new stories
    if (t === tab) { if (t !== 'browse') document.getElementById(t)!.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }) }
    else { flushSync(() => setOpenId(t)); location.hash = t }
    if (t === 'search') document.querySelector<HTMLInputElement>('#search input')!.focus() // must happen inside the tap, or phones keep the keyboard closed
  }
  const total = fresh.length
  const on = (t: Tab) => t === tab && !story
  return (
    <>
      <header className="bar" inert={!!story}>
        <h1><button onClick={() => go('home')}><Mark />{NAME}</button></h1>
        <span className="count">{tab !== 'browse' ? today() : seen < total ? `${seen + 1}/${total}` : 'done'}</span>
      </header>
      <div className={story ? 'views behind' : 'views'}>
        {(['home', 'search', 'saved'] as const).map((v) => <Headlines key={v} view={v} here={v === tab} active={on(v)} posts={news.posts} updated={news.updated} onOpen={open} />)}
        <Feed key={round.n} posts={fresh} everything={round.all || total === news.posts.length} here={tab === 'browse'} active={on('browse')} root={feed} seen={seen} onSeen={setSeen} onOpen={open} onAgain={() => newRound(true)} />
      </div>
      <Tabs tab={tab} covered={!!story} onPick={go} />
      {missing && older && <p className="gone" role="status">That story is no longer available. <button onClick={close}>OK</button></p>}
      <div className={story ? 'page open' : 'page'} ref={page} role="dialog" aria-modal="true" aria-label="Breakdown" tabIndex={-1}>
        <div className="back"><button onClick={close}><ArrowLeft size={20} aria-hidden="true" />Back</button></div>
        {shown && <Article key={shown.id} post={shown} posts={news.posts} onOpen={open} />}
      </div>
    </>
  )
}
