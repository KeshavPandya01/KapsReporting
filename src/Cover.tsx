import { memo, useState, type ReactNode, type SyntheticEvent } from 'react'
import { Camera } from 'lucide-react'
import { art, SMALL, topicOf, WIDE, type Topic } from './art.ts'
import type { Post } from './post.ts'
import { Logo } from './icons/Logo.tsx'

const URGENCY = { 'act-now': 'act now', plan: 'plan for it', know: 'good to know' } as const
export const urgencyOf = (p: Post) => (p.ongoing ? 'still going' : URGENCY[p.urgency])

export const Art = memo(function Art({ topic, seed, small }: { topic: Topic; seed: string; small: boolean }) {
  const size = small ? SMALL : WIDE
  const fit = topic === 'outage' || topic === 'release' ? 'none' : 'xMidYMid slice' // bars stretch, so none of them is cut off
  return (
    <svg className="art" viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio={fit} aria-hidden="true">
      {art(topic, seed, size).map((s, n) => <path key={n} className={s.line ? `${s.tone} line` : s.tone} d={s.d} strokeWidth={s.line} />)}
    </svg>
  )
})

const photos = import.meta.glob<string>('./stock/*.webp', { eager: true, query: '?url', import: 'default' })

/** What happened to each picture, so a story that comes back into view doesn't flicker. */
const known = new Map<string, 'shown' | 'drawn'>()

/** A story's picture: the one its source publishes, else a free photo that fits the topic, else our own drawing. A picture that is too small or doesn't load counts as none. */
export function Cover({ post: p, small = false, children }: { post: Post; small?: boolean; children?: ReactNode }) {
  const topic = topicOf(p), icons = p.icons.slice(0, small ? 1 : 3), stock = photos[`./stock/${p.stock}.webp`]
  const [, redraw] = useState(0)
  const url = [p.picture?.url, stock].find((u) => u && known.get(u) !== 'drawn')
  const is = url ? known.get(url) ?? 'waiting' : 'drawn'
  const settle = (how: 'shown' | 'drawn') => { known.set(url!, how); redraw((n) => n + 1) }
  const loaded = (e: SyntheticEvent<HTMLImageElement>) => { const { naturalWidth: w, naturalHeight: h } = e.currentTarget; settle(w >= 400 && w >= h && w <= h * 3 ? 'shown' : 'drawn') }
  const failed = () => { settle('drawn'); if (!navigator.onLine) addEventListener('online', () => known.delete(url!), { once: true }) } // without a connection it is worth another try later
  const from = { src: url, alt: '', referrerPolicy: 'no-referrer', loading: 'lazy', decoding: 'async', draggable: false } as const
  return (
    <span className={`cover ${small ? 'small ' : ''}${is}`} data-topic={topic}>
      {is === 'drawn' && <Art topic={topic} seed={p.id} small={small} />}
      {is !== 'drawn' && !small && <img key={`${url} glow`} className="glow" {...from} />}
      {is !== 'drawn' && <img key={url} className="photo" {...from} onLoad={loaded} onError={failed} />}
      {is === 'drawn' && <span className="logos" data-n={icons.length} aria-hidden="true">{icons.map((id) => <Logo key={id} id={id} />)}</span>}
      {!small && <span className="tags">{children}{is === 'shown' && <span className="from"><Camera size={13} aria-hidden="true" />{url === stock ? <span>Stock photo</span> : <><span className="hidden">Picture from </span><span>{p.picture!.from}</span></>}</span>}</span>}
    </span>
  )
}

export const Kind = ({ post: p }: { post: Post }) => <span className="kind">{p.kind}, {urgencyOf(p)}</span>
