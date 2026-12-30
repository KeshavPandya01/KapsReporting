import { useEffect, useState } from 'react'
import { Bookmark, BookmarkCheck, Check, Share2 } from 'lucide-react'
import type { Post } from './post.ts'
import { count } from './count.ts'
import { toggle, useSaved } from './saved.ts'

const SITE = 'https://keshavpandya01.github.io/KapsReporting/'
/** Each story has a small page of its own, so a shared link shows its headline in chats. */
export const linkTo = (id: string) => new URL(`s/${encodeURIComponent(id)}.html`, window.__NEWS__ ? SITE : new URL('.', location.href.split('#')[0])).href

export function Actions({ post }: { post: Post }) {
  const saved = useSaved().some((x) => x.id === post.id)
  const [note, setNote] = useState('')
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 2500); return () => clearTimeout(t) }, [note])
  const share = async () => {
    const url = linkTo(post.id)
    count('share', undefined, true)
    if (navigator.share) {
      try { await navigator.share({ title: post.headline, text: post.headline, url }); return }
      catch (e) { if ((e as Error).name === 'AbortError') return } // closed the share sheet
    }
    try { await navigator.clipboard.writeText(url); setNote('Link copied') } catch { setNote(url) }
  }
  return (
    <div className="actions">
      <button aria-pressed={saved} onClick={() => { if (!saved) count('save', undefined, true); toggle(post) }}>{saved ? <BookmarkCheck size={20} /> : <Bookmark size={20} />}<span>{saved ? 'Saved' : 'Save'}</span></button>
      <button onClick={share}>{note === 'Link copied' ? <Check size={20} /> : <Share2 size={20} />}<span aria-live="polite">{note || 'Share'}</span></button>
    </div>
  )
}
