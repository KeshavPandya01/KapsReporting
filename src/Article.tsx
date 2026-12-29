import { whenOf, type Post } from './post.ts'
import { Actions } from './Actions.tsx'
import { Figure } from './Figure.tsx'
import { Kind } from './Feed.tsx'
import { related } from './related.ts'

const Links = ({ list }: { list: { title: string; url: string }[] }) => (
  <ul>{list.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noreferrer">{x.title}</a></li>)}</ul>
)

/** The same breakdown for every story. A section only disappears when its source has nothing to put there. */
export function Article({ post: p, posts, onOpen }: { post: Post; posts: Post[]; onOpen: (id: string) => void }) {
  const same = related(p, posts)
  const { check: c, how } = p
  return (
    <article>
      <Kind post={p} />
      <h1>{p.headline}</h1>
      <Actions post={p} />
      <dl className="qa">
        <div><dt>What happened</dt><dd>{p.summary}</dd></div>
        <div><dt>What was affected</dt><dd>{p.affected}</dd></div>
        <div><dt>When it happened</dt><dd>{whenOf(p)}</dd></div>
        <div><dt>Does it affect me?</dt><dd>{p.affectsYou}</dd></div>
        <div><dt>What should I do?</dt><dd>{p.action}</dd></div>
      </dl>
      <Figure data={p.figure} />

      {how && (
        <>
          <h2>{how.title}</h2>
          {how.steps && (
            <div className="steps">
              {how.steps.map((x, n) => (
                <section key={n}>
                  <h3>{x.title}</h3>
                  <div>
                    <p>{x.body}</p>
                    {x.note && <p className="dim">{x.note}</p>}
                    {x.next && <p><strong>{x.next.label}:</strong> {x.next.body}</p>}
                  </div>
                </section>
              ))}
            </div>
          )}
          {how.text && <div className="prose">{how.text.split('\n').map((t) => <p key={t}>{t}</p>)}</div>}
          {how.credit && <p className="dim credit">{how.credit}</p>}
        </>
      )}
      {p.flaws && <><h2>{p.kind === 'Malware' ? 'The packages' : 'Every flaw in this update'}</h2><Links list={p.flaws} /></>}

      {c && (c.code || c.table || !!c.list?.length) && (
        <>
          <h2>{p.kind === 'Developer talk' ? 'How big is it?' : 'Check your own setup'}</h2>
          {c.code && <pre className="code">{c.code}</pre>}
          {c.table && (
            <table>
              <thead><tr>{c.table.head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>{c.table.rows.map((r, n) => <tr key={n}>{r.map((x, i) => <td key={i}>{x}</td>)}</tr>)}</tbody>
            </table>
          )}
          {!!c.list?.length && <ul>{c.list.map((x) => <li key={x}>{x}</li>)}</ul>}
        </>
      )}

      {p.timeline && (
        <>
          <h2>Timeline</h2>
          {p.timeline.note && <p className="dim">{p.timeline.note}</p>}
          <dl className="time">{p.timeline.items.map((x) => <div key={x.when}><dt>{x.when}</dt><dd>{x.what}</dd></div>)}</dl>
        </>
      )}
      {!!p.unclear?.length && <><h2>Still unclear</h2><ul>{p.unclear.map((x) => <li key={x}>{x}</li>)}</ul></>}
      {same.length > 0 && <><h2>Related stories</h2><ul className="related">{same.map((s) => <li key={s.id}><button onClick={() => onOpen(s.id)}>{s.headline}</button></li>)}</ul></>}

      <h2>Sources</h2>
      <p className="dim">{p.trust}</p>
      <Links list={p.sources} />
    </article>
  )
}
