import type { LiveItem } from './content/live.ts'
import { ago, date } from './ago.ts'
import { Icon } from './icons/Icon.tsx'

const TRUST = { Announcement: 'official', Vulnerability: 'official', Malware: 'official', Outage: 'official', News: 'news report', Discussion: 'not checked' } as const

export function LiveKind({ item: i }: { item: LiveItem }) {
  const hot = i.urgent || i.ongoing
  return (
    <p className="kind">
      <span className="logos"><Icon id={i.icon} size={26} /></span>
      <span>{i.kind}, <span className={hot ? 'mark' : 'dim'}>{i.ongoing ? 'still going' : i.urgent ? 'urgent if you use it' : TRUST[i.kind]}</span></span>
    </p>
  )
}

/** An automatic card. It shows what the source says, without rewriting it. */
export function Live({ item: i, onOpen }: { item: LiveItem; onOpen: (id: string) => void }) {
  const text = i.about || i.text
  return (
    <section className="story live">
      <div className="head">
        <LiveKind item={i} />
        <h2>{i.title}</h2>
        {text && <p className="sum">{text}</p>}
        <dl className="facts">
          {i.affected && <div><dt>Affected</dt><dd>{i.affected}</dd></div>}
          {i.fixed && <div><dt>Fixed in</dt><dd>{i.fixed}</dd></div>}
          <div><dt>When</dt><dd>{i.dayOnly ? date(i.at) : ago(i.at)}</dd></div>
          <div><dt>Source</dt><dd>{i.source}</dd></div>
        </dl>
      </div>
      <button className="more" onClick={() => onOpen(i.id)}>Read the breakdown</button>
    </section>
  )
}
