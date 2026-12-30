import { memo, type ReactNode } from 'react'
import { art, SMALL, topicOf, WIDE } from './art.ts'
import type { Post } from './post.ts'
import { Logo } from './icons/Logo.tsx'

const URGENCY = { 'act-now': 'act now', plan: 'plan for it', know: 'good to know' } as const
export const urgencyOf = (p: Post) => (p.ongoing ? 'still going' : URGENCY[p.urgency])

const Art = memo(function Art({ topic, seed, small }: { topic: ReturnType<typeof topicOf>; seed: string; small: boolean }) {
  const size = small ? SMALL : WIDE
  const fit = topic === 'outage' || topic === 'release' ? 'none' : 'xMidYMid slice' // bars stretch, so none of them is cut off
  return (
    <svg className="art" viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio={fit} aria-hidden="true">
      {art(topic, seed, size).map((s, n) => <path key={n} className={s.line ? `${s.tone} line` : s.tone} d={s.d} strokeWidth={s.line} />)}
    </svg>
  )
})

/** A story's picture, drawn from its topic and logo. */
export function Cover({ post: p, small = false, children }: { post: Post; small?: boolean; children?: ReactNode }) {
  const topic = topicOf(p), icons = p.icons.slice(0, small ? 1 : 3)
  return (
    <span className={small ? 'cover small' : 'cover'} data-topic={topic}>
      <Art topic={topic} seed={p.id} small={small} />
      <span className="logos" data-n={icons.length} aria-hidden="true">{icons.map((id) => <Logo key={id} id={id} />)}</span>
      {children}
    </span>
  )
}

export const Kind = ({ post: p }: { post: Post }) => <span className="kind">{p.kind}, {urgencyOf(p)}</span>
