import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check } from 'lucide-react'
import { Mark } from './Brand.tsx'
import { Art } from './Cover.tsx'
import { Icon } from './icons/Icon.tsx'
import type { Post } from './post.ts'
import { choose, forYou, hasPicks, STACK, TOPICS, useTaste } from './taste.ts'

const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])

/** Two short questions. The answers put the reader's own news first, and never hide the rest. */
export function Picks({ posts, onDone }: { posts: Post[]; onDone: (changed: boolean) => void }) {
  const before = useTaste()
  const [step, setStep] = useState(0)
  const [mine, setMine] = useState({ stack: before.stack, topics: before.topics })
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { box.current!.scrollTop = 0; box.current!.querySelector('h1')!.focus({ preventScroll: true }) }, [step])
  const t = { asked: true, ...mine }, some = hasPicks(t), n = some ? posts.filter(forYou(t)).length : 0
  const skip = () => { choose(before); onDone(false) }
  const done = () => { choose(t); onDone(true) }
  return (
    <div className="picker" role="dialog" aria-modal="true" aria-label="Your picks" onKeyDown={(e) => { if (e.key === 'Escape') skip() }}>
      <div className="picker-top">
        {step ? <button onClick={() => setStep(0)}><ArrowLeft size={20} aria-hidden="true" />Back</button> : <Mark size={26} />}
        <button onClick={skip}>{before.asked ? 'Cancel' : 'Skip'}</button>
      </div>
      <div className="picker-body" ref={box}>
        {step === 0 ? <>
          <h1 tabIndex={-1}>What do you work with?</h1>
          <p>News about these comes first. Pick as many as you like.</p>
          <div className="stack">{STACK.map((s) => (
            <button key={s.id} aria-pressed={mine.stack.includes(s.id)} onClick={() => setMine({ ...mine, stack: flip(mine.stack, s.id) })}>
              <Icon id={s.icon} size={30} /><span>{s.name}</span>
            </button>))}</div>
        </> : <>
          <h1 tabIndex={-1}>What do you want to hear about?</h1>
          <p>You can change this at any time. Your picks stay on this device.</p>
          <div className="topics">{TOPICS.map((s) => (
            <button key={s.id} data-topic={s.topic} aria-pressed={mine.topics.includes(s.id)} onClick={() => setMine({ ...mine, topics: flip(mine.topics, s.id) })}>
              <Art topic={s.topic} seed={s.id} small={false} /><span className="name">{s.name}</span>
              <span className="tick" aria-hidden="true"><Check size={15} strokeWidth={3} /></span>
            </button>))}</div>
        </>}
      </div>
      <div className="picker-foot">
        <p role="status">{!some ? 'Nothing picked yet' : n === 1 ? '1 story this week is for you' : `${n || 'No'} stories this week are for you`}</p>
        {step === 0 ? <button className="more" onClick={() => setStep(1)}>Next</button> : <button className="more" onClick={done}>{some ? 'Show my feed' : 'Show everything'}</button>}
      </div>
    </div>
  )
}
