import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { whenOf, type Post } from './post.ts'
import { Actions } from './Actions.tsx'
import { Figure } from './Figure.tsx'
import { Icon } from './icons/Icon.tsx'
import { calm } from './calm.ts'
import { markSeen } from './seen.ts'

const URGENCY = { 'act-now': 'act now', plan: 'plan for it', know: 'good to know' } as const

export function Kind({ post: p }: { post: Post }) {
  return (
    <p className="kind">
      <span className="logos">{p.icons.map((id) => <Icon key={id} id={id} size={26} />)}</span>
      <span>{p.kind}, <span className={p.urgency === 'act-now' ? 'mark' : 'dim'}>{p.ongoing ? 'still going' : URGENCY[p.urgency]}</span></span>
    </p>
  )
}

export function goTo(feed: HTMLElement, screen: number, jump = false) {
  const all = feed.children
  all[Math.max(0, Math.min(all.length - 1, screen))]?.scrollIntoView({ behavior: jump || calm() ? 'auto' : 'smooth' })
}

const BATCH = 8

/** Gives each card the roomiest spacing that still fits the screen. Without a mark, a card uses the tightest one. */
function space(feed: HTMLElement) {
  let cards = [...feed.querySelectorAll<HTMLElement>('.story:not(.end)')]
  for (const room of ['3', '2', '1', '0']) {
    for (const c of cards) c.dataset.room = room
    cards = cards.filter((c) => c.offsetHeight > feed.clientHeight + 1)
  }
  for (const c of cards) delete c.dataset.room
}

/** One screen per story, and the last one is the end. */
export function Feed({ posts, everything, here, active, seen, onSeen, onOpen, onAgain, root }: {
  posts: Post[]; everything: boolean; here: boolean; active: boolean; seen: number; onSeen: (screen: number) => void; onOpen: (id: string) => void; onAgain: () => void
  root: RefObject<HTMLElement | null>
}) {
  const [shown, setShown] = useState(BATCH)
  const cards = posts.slice(0, shown)
  const drawn = useRef(new WeakSet<Element>())

  useLayoutEffect(() => space(root.current!), [posts, cards.length, root])
  useEffect(() => {
    const feed = root.current!, again = () => space(feed)
    const size = new ResizeObserver(again)
    size.observe(feed)
    document.fonts.ready.then(again)
    return () => size.disconnect()
  }, [root])

  // A story counts as seen once it has stayed on screen for a moment.
  const current = active ? posts[seen] : undefined
  useEffect(() => {
    if (!current) return
    const t = setTimeout(() => markSeen(current), 500)
    return () => clearTimeout(t)
  }, [current])

  // Adds more cards well before the reader reaches the last one.
  useEffect(() => { if (shown < posts.length && seen > shown - 5) setShown(shown + BATCH) }, [seen, shown, posts.length])

  useEffect(() => {
    const feed = root.current!
    const watcher = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        const el = e.target as HTMLElement
        onSeen([...feed.children].indexOf(el))
        requestAnimationFrame(() => el.classList.remove('wait'))
      }
    }, { root: feed, rootMargin: '-50% 0px' }) // whichever screen crosses the middle
    for (const el of feed.children) {
      if (!calm() && !drawn.current.has(el)) el.classList.add('wait')
      drawn.current.add(el)
      watcher.observe(el)
    }
    return () => watcher.disconnect()
  }, [posts, cards.length, onSeen, root])

  const keys = (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    goTo(root.current!, seen + step)
  }

  return (
    <main className={here ? 'view feed here' : 'view feed'} id="browse" ref={root} inert={!active} tabIndex={0} onKeyDown={keys} aria-label="Browse">
      {cards.map((p) => (
        <section className="story" key={p.id}>
          <div className="text">
            <div className="head">
              <Kind post={p} />
              <h2>{p.headline}</h2>
              <p className="sum">{p.summary}</p>
              <dl className="facts">
                <div><dt>Affected</dt><dd>{p.affected}</dd></div>
                <div><dt>When</dt><dd>{whenOf(p)}</dd></div>
              </dl>
              <p className="do">{p.action}</p>
            </div>
            <div className="foot">
              <button className="more" onClick={() => onOpen(p.id)}>Read the breakdown</button>
              <Actions post={p} />
            </div>
          </div>
          <Figure data={p.figure} />
        </section>
      ))}
      <section className="story end">
        <div className="head">
          <h2>You’re all caught up.</h2>
          <p className="sum">{everything ? 'That was the last seven days.' : 'You’ve seen every story from the last seven days. They’re still in Home and Search.'}</p>
        </div>
        <button className="more" onClick={onAgain}>Browse them again</button>
      </section>
    </main>
  )
}
