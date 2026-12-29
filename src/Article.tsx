import type { Story } from './content/schema.ts'
import { Figure } from './Figure.tsx'
import { Kind } from './Feed.tsx'

export function Article({ story: s }: { story: Story }) {
  return (
    <article>
      <Kind story={s} />
      <h1>{s.headline}</h1>
      <dl className="qa">
        <div><dt>What happened</dt><dd>{s.summary}</dd></div>
        <div><dt>What was affected</dt><dd>{s.affected}</dd></div>
        <div><dt>When it happened</dt><dd>{s.when}</dd></div>
        <div><dt>Does it affect me?</dt><dd>{s.affectsYou}</dd></div>
        <div><dt>What should I do?</dt><dd>{s.action}</dd></div>
      </dl>
      <Figure data={s.figure} />

      <h2>{s.kind === 'Breach' || s.kind === 'Outage' || s.kind === 'Vulnerability' || s.kind === 'Privacy' ? 'How it happened' : 'What changes'}</h2>
      <div className="steps">
        {s.steps.map((x) => (
          <section key={x.title}>
            <h3>{x.title}</h3>
            <div>
              <p>{x.body}</p>
              {x.note && <p className="dim">{x.note}</p>}
              {x.next && <p><strong>{x.next.label}:</strong> {x.next.body}</p>}
            </div>
          </section>
        ))}
      </div>

      <h2>Check your own setup</h2>
      {s.check.code && <pre className="code">{s.check.code}</pre>}
      {s.check.table && (
        <table>
          <thead><tr>{s.check.table.head.map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>{s.check.table.rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
        </table>
      )}
      <ul>{s.check.list.map((x) => <li key={x}>{x}</li>)}</ul>

      <h2>Timeline</h2>
      {s.timeline.note && <p className="dim">{s.timeline.note}</p>}
      <dl className="time">{s.timeline.items.map((x) => <div key={x.when}><dt>{x.when}</dt><dd>{x.what}</dd></div>)}</dl>

      {s.unclear.length > 0 && <><h2>Still unclear</h2><ul>{s.unclear.map((x) => <li key={x}>{x}</li>)}</ul></>}

      <h2>Sources</h2>
      <p className="dim">{s.trust}</p>
      <ul>{s.sources.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noreferrer">{x.title}</a></li>)}</ul>
    </article>
  )
}
