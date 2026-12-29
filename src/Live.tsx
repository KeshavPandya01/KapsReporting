import type { LiveItem } from './content/live.ts'
import { ago, date } from './ago.ts'
import { Icon } from './icons/Icon.tsx'

const TRUST = { Announcement: 'official', Vulnerability: 'official', Malware: 'official', Outage: 'official', News: 'news report', Discussion: 'not checked' } as const

/** An automatic card. It shows what the source says and links to it. */
export function Live({ item: i }: { item: LiveItem }) {
  return (
    <section className="story live">
      <div className="head">
        <p className="kind">
          <span className="logos"><Icon id={i.icon} size={26} /></span>
          <span>{i.kind}, <span className={i.urgent ? 'mark' : 'dim'}>{i.urgent ? 'urgent if you use it' : TRUST[i.kind]}</span></span>
        </p>
        <h2>{i.title}</h2>
        {i.text && <p className="sum">{i.text}</p>}
        <dl className="facts">
          {i.affected && <div><dt>Affected</dt><dd>{i.affected}</dd></div>}
          {i.fixed && <div><dt>Fixed in</dt><dd>{i.fixed}</dd></div>}
          <div><dt>When</dt><dd>{i.dayOnly ? date(i.at) : ago(i.at)}</dd></div>
          <div><dt>Source</dt><dd>{i.source}</dd></div>
        </dl>
      </div>
      <a className="more" href={i.url} target="_blank" rel="noreferrer">Read it at the source</a>
    </section>
  )
}
