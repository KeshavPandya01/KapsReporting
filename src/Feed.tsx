import { useEffect, type KeyboardEvent, type RefObject } from 'react'
import type { Edition, Story } from './content/schema.ts'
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

/** Screen 0 is the headlines, 1 to n are the stories, and the last one is the end. */
export function Feed({ edition, covered, seen, onSeen, onOpen, root }: {
  edition: Edition; covered: boolean; seen: number; onSeen: (screen: number) => void; onOpen: (id: string) => void
  root: RefObject<HTMLElement | null>
}) {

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
      if (!calm()) el.classList.add('wait')
      watcher.observe(el)
    }
    return () => watcher.disconnect()
  }, [edition, onSeen, root])

  const keys = (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    goTo(root.current!, seen + step)
  }

  return (
    <main className="feed" ref={root} inert={covered} tabIndex={0} onKeyDown={keys} aria-label="Today’s stories">
      <section className="headlines">
        <h1>Today’s headlines</h1>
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
      <section className="story end">
        <div className="head">
          <h2>That’s everything for today.</h2>
          <p className="sum">{closing(edition.stories)}</p>
        </div>
        <button className="more" onClick={() => goTo(root.current!, 0)}>Back to the headlines</button>
      </section>
    </main>
  )
}
