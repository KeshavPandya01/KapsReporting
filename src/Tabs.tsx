import { Bookmark, GalleryVertical, House, Search } from 'lucide-react'

export const TABS = ['home', 'browse', 'search', 'saved'] as const
export type Tab = (typeof TABS)[number]
const LOOK = { home: ['Home', House], browse: ['Browse', GalleryVertical], search: ['Search', Search], saved: ['Saved', Bookmark] } as const

export function Tabs({ tab, covered, onPick }: { tab: Tab; covered: boolean; onPick: (t: Tab) => void }) {
  return (
    <nav className="tabs" aria-label="Main" inert={covered}>
      {TABS.map((t) => {
        const [label, Icon] = LOOK[t]
        return <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => onPick(t)}><Icon size={22} strokeWidth={t === tab ? 2.4 : 1.7} aria-hidden="true" />{label}</button>
      })}
    </nav>
  )
}
