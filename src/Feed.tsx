import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import type { Edition, Story } from './content/schema.ts'
import type { LiveItem } from './content/live.ts'
import { Live } from './Live.tsx'
import { ago } from './ago.ts'
import { Figure } from './Figure.tsx'
import { Icon } from './icons/Icon.tsx'
import { calm } from './calm.ts'

const URGENCY = { 'act-now': 'act now', plan: 'plan for it', know: 'good to know' } as const

export function Kind({ story }: { story: Story }) {
  return (
    <p className="kind">
      <span className="logos">{story.icons.map((id) => <Icon key={id} id={id} size={26} />)}</span>
      <span>{story.kind}, <span className={story.urgency === 'act-now' ? 'mark' : 'dim'}>{URGENCY[story.urgency]}</span></span>
    </p>
  )
}

function Facts({ story }: { story: Story }) {
  return (
    <dl className="facts">
      <div><dt>Affected</dt><dd>{story.affected}</dd></div>
      <div><dt>When</dt><dd>{story.when}</dd></div>
    </dl>
  )
}

const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']
export function closing(stories: Story[]): string {
  const urgent = stories.filter((s) => s.urgency === 'act-now').length
  const count = `${NUMBERS[stories.length] ?? stories.length} ${stories.length === 1 ? 'story' : 'stories'}.`
  if (!urgent) return `${count} Nothing needs you to act today.`
  return `${count} ${NUMBERS[urgent] ?? urgent} ${urgent === 1 ? 'needs' : 'need'} you to act now.`
}

export function goTo(feed: HTMLElement, screen: number, jump = false) {
  const all = feed.children
  all[Math.max(0, Math.min(all.length - 1, screen))]?.scrollIntoView({ behavior: jump || calm() ? 'auto' : 'smooth' })
}

const BATCH = 8

/** Screen 0 is the headlines, 1 to n are the written stories, then live cards, and the last one is the end. */
export function Feed({ edition, live, updated, covered, seen, onSeen, onOpen, root }: {
  edition: Edition; live: LiveItem[]; updated?: string; covered: boolean; seen: number; onSeen: (screen: number) => void; onOpen: (id: string) => void
  root: RefObject<HTMLElement | null>
}) {
  const [shown, setShown] = useState(BATCH)
  const cards = live.slice(0, shown)
  const drawn = useRef(new WeakSet<Element>())

  // Adds more cards well before the reader reaches the last one.
  useEffect(() => {
    if (shown < live.length && seen > edition.stories.length + shown - 5) setShown(shown + BATCH)
  }, [seen, shown, live.length, edition])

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
  }, [edition, cards.length, onSeen, root])

  const keys = (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    goTo(root.current!, seen + step)
  }

  return (
    <main className="feed" ref={root} inert={covered} tabIndex={0} onKeyDown={keys} aria-label="Stories">
      <section className="headlines">
        <h1>Top {edition.stories.length} stories</h1>
        <p className="dim">{closing(edition.stories)}</p>
        <ol>
          {edition.stories.map((s, i) => (
            <li key={s.id}>
              <button onClick={() => goTo(root.current!, i + 1, true)}>
                <Icon id={s.icons[0]!} size={24} />
                <span>
                  <strong>{s.headline}</strong>
                  <span className="fact"><i>Affected</i> <span>{s.affected}</span></span>
                  <span className="fact"><i>When</i> <span>{s.when}{s.urgency === 'act-now' && <>, <span className="mark">act now</span></>}</span></span>
                </span>
              </button>
            </li>
          ))}
        </ol>
        {live.length > 0 && (
          <button className="latest" onClick={() => goTo(root.current!, edition.stories.length + 1, true)}>
            Latest: {live.length} more{updated && `, updated ${ago(updated)}`}
          </button>
        )}
      </section>
      {edition.stories.map((s) => (
        <section className="story" key={s.id}>
          <div className="text">
            <div className="head">
              <Kind story={s} />
              <h2>{s.headline}</h2>
              <p className="sum">{s.summary}</p>
              <Facts story={s} />
              <p className="do">{s.action}</p>
            </div>
            <button className="more" id={`open-${s.id}`} onClick={() => onOpen(s.id)}>Read the breakdown</button>
          </div>
          <Figure data={s.figure} />
        </section>
      ))}
      {cards.map((i) => <Live key={i.id} item={i} />)}
      <section className="story end">
        <div className="head">
          <h2>You’re all caught up.</h2>
          <p className="sum">{live.length > 0 ? 'That was the last seven days.' : 'New stories will appear here.'}</p>
        </div>
        <button className="more" onClick={() => goTo(root.current!, 0)}>Back to the headlines</button>
      </section>
    </main>
  )
}
