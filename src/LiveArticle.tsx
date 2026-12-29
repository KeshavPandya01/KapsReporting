import type { Edition } from './content/schema.ts'
import type { LiveItem } from './content/live.ts'
import { ago, date } from './ago.ts'
import { LiveKind } from './Live.tsx'
import { Icon } from './icons/Icon.tsx'
import { related } from './related.ts'

const SURE = {
  Vulnerability: 'Yes. It comes from an official security database.', Malware: 'Yes. It comes from an official security database.',
  Outage: 'Yes. The company reported it itself.', Announcement: 'Yes. The makers published it themselves.',
  News: 'It’s a news report. We haven’t checked it with the people involved.',
  Discussion: 'Not checked. Developers are sharing it on Hacker News, which doesn’t make it true.',
} as const

/** A breakdown built from what the source publishes. Sections appear only when there is something to put in them. */
export function LiveArticle({ item: i, news, onOpen }: { item: LiveItem; news: { edition: Edition; live: LiveItem[] }; onOpen: (id: string) => void }) {
  const d = i.detail ?? {}
  const written = news.edition.stories.map((s) => ({ id: s.id, name: s.headline, full: true }))
  const same = related(i.title, i.id, [...written, ...news.live.map((x) => ({ id: x.id, name: x.title, full: false }))])
  const site = new URL(i.url).hostname.replace(/^www\./, '')
  const links = [{ title: i.kind === 'Discussion' || i.kind === 'News' ? `The full story, ${site}` : i.source, url: i.url }, ...(d.links ?? [])]
    .filter((l, n, all) => all.findIndex((x) => x.url === l.url) === n)
  const short = i.about || (i.kind === 'Discussion' ? undefined : i.text)
  // Some sources only give one paragraph. Show it whole, once.
  const once = !!short && !!d.text && d.text.startsWith(short.replace(/…$/, '').slice(0, 80))
  const what = once ? d.text : short
  return (
    <article>
      <LiveKind item={i} />
      <h1>{i.title}</h1>
      <dl className="qa">
        {what && <div><dt>What happened</dt><dd>{what}</dd></div>}
        {i.affected && <div><dt>What was affected</dt><dd>{i.affected}</dd></div>}
        {i.fixed && <div><dt>Is there a fix?</dt><dd>{/^No fix/.test(i.fixed) ? 'None is listed yet.' : i.fixed}</dd></div>}
        <div><dt>When it was reported</dt><dd>{i.dayOnly ? date(i.at) : `${ago(i.at)}, ${date(i.at)}`}</dd></div>
        <div><dt>Is it confirmed?</dt><dd>{SURE[i.kind]}</dd></div>
        {i.kind === 'Discussion' && <div><dt>How big is it?</dt><dd>{i.text}</dd></div>}
      </dl>

      {d.route && (
        <>
          <h2>What an attacker needs, and gets</h2>
          <ol className="route fig">
            {d.route.map((r) => <li key={r.label}><Icon id={r.icon} size={18} /><span>{r.label}</span><span className={r.good ? 'note good' : 'note'}>{r.note}</span></li>)}
          </ol>
          <p className="dim credit">{d.score ? `Read from its official severity score, ${d.score} out of 10.` : 'Read from its official severity rating.'} Red makes an attack easier or worse, green makes it harder.</p>
        </>
      )}
      {d.updates && (
        <>
          <h2>How it unfolded</h2>
          <div className="steps">
            {d.updates.map((u, n) => <section key={n}><h3>{u.state}</h3><div><p className="dim">{u.when}</p><p>{u.text}</p></div></section>)}
          </div>
        </>
      )}
      {d.text && !once && <><h2>The details</h2><div className="text">{d.text.split('\n').map((p) => <p key={p}>{p}</p>)}</div></>}
      {d.credit && <p className="dim credit">{d.credit}</p>}
      {d.weakness && <p className="credit"><strong>Type of mistake:</strong> {d.weakness.join(', ')}</p>}
      {d.flaws && (
        <><h2>{i.kind === 'Malware' ? 'The packages' : 'Every flaw in this update'}</h2>
          <ul>{d.flaws.map((f) => <li key={f.url}><a href={f.url} target="_blank" rel="noreferrer">{f.title}</a></li>)}</ul></>
      )}
      {(d.versions || d.check || d.todo) && <h2>Check your own setup</h2>}
      {d.check && <pre className="code">{d.check}</pre>}
      {d.versions && (
        <table>
          <thead><tr><th>Package</th><th>Affected</th><th>Fixed in</th></tr></thead>
          <tbody>{d.versions.map((v, n) => <tr key={n}><td>{v.name}</td><td>{v.affected}</td><td>{v.fixed}</td></tr>)}</tbody>
        </table>
      )}
      {d.todo && <ul>{d.todo.map((t) => <li key={t}>{t}</li>)}</ul>}

      {same.length > 0 && (
        <><h2>More on this</h2>
          <ul className="related">{same.map((s) => <li key={s.id}><button onClick={() => onOpen(s.id)}>{s.name}</button>{s.full && <span className="dim">, full breakdown</span>}</li>)}</ul></>
      )}
      <h2>Sources</h2>
      <ul>{links.map((l) => <li key={l.url}><a href={l.url} target="_blank" rel="noreferrer">{l.title}</a></li>)}</ul>
      <p className="dim credit">This page was put together automatically from its source. Nobody has rewritten it.</p>
    </article>
  )
}
