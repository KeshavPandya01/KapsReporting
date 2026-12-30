import { StrictMode, useEffect, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { CircleAlert, CircleCheck } from 'lucide-react'
import type { Edition, Written } from '../content/schema.ts'
import type { Live } from '../content/live.ts'
import { ago } from '../ago.ts'
import { Mark, NAME } from '../Brand.tsx'
import { dashboard, isOff, setOff } from '../count.ts'
import { toPosts } from '../post.ts'
import { problems, rows, type History, type Line, type Refresh, type Row, type Run } from './health.ts'
import { unseal, type Box } from './lock.ts'
import { Tile, Visits } from './charts.tsx'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-600.css'
import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import '../styles.css'
import './monitor.css'

const REPO = 'KeshavPandya01/KapsReporting'
const WORKFLOW = `https://github.com/${REPO}/actions/workflows/live.yml`
const BY: Record<string, string> = { timer: 'By itself', schedule: 'By itself', workflow_dispatch: 'By hand', push: 'Code change' }
const time = (at: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(at))
const digits = (n: number) => n.toLocaleString('en-IN')
const compact = (n: number) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n)

type Data = { live?: Live; posts: { kind: string; when?: string }[]; history: History; runs?: Run[] }
const get = (f: string) => fetch(`content/${f}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : undefined)).catch(() => undefined)
const KEY = 'monitor-password'
const remembered = () => { try { return localStorage.getItem(KEY) ?? '' } catch { return '' } }
const remember = (p: string) => { try { if (p) localStorage.setItem(KEY, p); else localStorage.removeItem(KEY) } catch { /* private window: ask again next time */ } }

/** The history, 'none' when the site has no locked history yet, or undefined for a wrong password. */
async function open(password: string): Promise<History | 'none' | undefined> {
  const box = await get('status.json') as Box | undefined
  if (!box?.data) return 'none'
  const text = await unseal(box, password)
  return text === undefined ? undefined : JSON.parse(text)
}

async function load(password: string): Promise<Data> {
  const [live, written, status, index, runs] = await Promise.all([get('live.json') as Promise<Live | undefined>, get('written.json'), open(password), get('index.json'),
    fetch(`https://api.github.com/repos/${REPO}/actions/runs?per_page=50`).then((r) => (r.ok ? r.json() : undefined)).catch(() => undefined)])
  const editions = (await Promise.all(((index?.days ?? []) as string[]).filter((d) => Date.now() - Date.parse(d) < 7 * 86_400_000).map((d) => get(`${d}.json`)))).filter(Boolean) as Edition[]
  return {
    live, history: typeof status === 'object' ? status : { refreshes: [] }, posts: toPosts(editions, live?.items ?? [], (written?.items ?? []) as Written[]),
    runs: runs?.workflow_runs,
  }
}

const Stories = ({ title, list }: { title: string; list?: Line[] }) => (list?.length ? (
  <><h4>{title}, {list.length}</h4><ul>{list.map((x, n) => <li key={n}>{x.id ? <a href={`./#${x.id}`} target="_blank" rel="noreferrer">{x.title}</a> : x.title}{x.why && <span className="dim">. {x.why}</span>}</li>)}</ul></>
) : null)

function RunRow({ row: { at, by, run, refresh: r, result, bad } }: { row: Row }) {
  const number = run?.run_number ?? r?.run?.number, link = run?.html_url ?? (r?.run && `https://github.com/${REPO}/actions/runs/${r.run.id}`)
  return (
    <details>
      <summary><span>{time(at)}<span className="dim">{BY[by] ?? by}</span></span><span className={bad ? 'mark' : undefined}>{result}</span></summary>
      {link && <p><a href={link} target="_blank" rel="noreferrer">Open run {number} on GitHub</a></p>}
      {r && <p>{r.stories} reports from {r.sources - r.failed.length} of {r.sources} sources{r.tokens ? `, ${digits(r.tokens)} Claude tokens` : ''}.</p>}
      {r && <><Stories title="Breakdowns written" list={r.wrote} /><Stories title="New in the feed" list={r.fresh} /><Stories title="Left out" list={r.left} /><Stories title="Kept short, facts not confirmed" list={r.unsure} /></>}
      {!!r?.failed.length && <><h4>Sources not readable</h4><ul>{r.failed.map((f) => <li key={f}>{f}</li>)}</ul></>}
      {r && !r.fresh && !r.wrote && <p className="dim">This run is from before story lists were kept.</p>}
    </details>
  )
}

function Gate() {
  const [password, setPassword] = useState('')
  const [state, setState] = useState<'ask' | 'checking' | 'wrong' | 'none' | 'in'>(remembered() ? 'checking' : 'ask')
  const [typed, setTyped] = useState('')
  const attempt = async (p: string) => {
    setState('checking')
    const got = await open(p)
    if (typeof got === 'object') { remember(p); setPassword(p); setState('in') } else { if (!got) remember(''); setState(got === 'none' ? 'none' : 'wrong') }
  }
  useEffect(() => { if (remembered()) void attempt(remembered()) }, [])
  if (state === 'in') return <Monitor password={password} onLock={() => { remember(''); setPassword(''); setTyped(''); setState('ask') }} />
  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); if (typed) void attempt(typed) }}>
      <h1>Private page</h1>
      <input type="text" name="username" autoComplete="username" value="monitor" readOnly hidden />
      <label>Password<input type="password" autoComplete="current-password" value={typed} onChange={(e) => setTyped(e.target.value)} /></label>
      <button className="more" disabled={state === 'checking'}>{state === 'checking' ? 'Checking' : 'Open'}</button>
      <p role="status">{state === 'wrong' ? 'That password is not right.' : state === 'none' ? 'Nothing to open yet. The page starts working after a refresh with a password set.' : ''}</p>
    </form>
  )
}

function Monitor({ password, onLock }: { password: string; onLock: () => void }) {
  const [data, setData] = useState<Data>()
  const [off, setOffState] = useState(isOff)
  const [more, setMore] = useState(false)
  useEffect(() => {
    const go = () => { if (!document.hidden) load(password).then(setData) }
    go()
    const t = setInterval(go, 5 * 60_000)
    return () => clearInterval(t)
  }, [password])
  if (!data) return <p className="dim">Checking</p>
  const { live, posts, history: { refreshes, traffic } } = data
  const wrong = problems(refreshes, live?.updated, data.runs?.filter((r) => r.conclusion === 'failure' && Date.now() - Date.parse(r.created_at) < 86_400_000).length ?? 0)
  const full = posts.filter((p) => p.when).length
  const kinds = [...new Set(posts.map((p) => p.kind))].map((k) => { const all = posts.filter((p) => p.kind === k); return { k, all: all.length, full: all.filter((p) => p.when).length } }).sort((a, b) => b.all - a.all)
  const day = refreshes.filter((r) => Date.now() - Date.parse(r.at) < 86_400_000)
  const sum = (f: (r: Refresh) => number | undefined) => day.reduce((n, r) => n + (f(r) ?? 0), 0)
  const all = rows(refreshes, data.runs ?? []), written = sum((r) => r.written), alone = day.filter((r) => BY[r.by] === 'By itself').length
  return (
    <>
      <section className={wrong.length ? 'state wrong' : 'state'}>
        {wrong.length ? <CircleAlert size={24} aria-hidden /> : <CircleCheck size={24} aria-hidden />}
        <div>
          <h1>{wrong.length ? `${wrong.length} ${wrong.length === 1 ? 'thing needs' : 'things need'} attention` : 'Everything is working'}</h1>
          {wrong.map((p) => <p key={p.what}>{p.what} <span className="dim">{p.todo}</span></p>)}
          {!data.runs && <p className="dim">GitHub didn’t answer, so failed refreshes can’t be shown right now.</p>}
        </div>
      </section>

      <Visits traffic={traffic} dashboard={dashboard} />

      <h2>News</h2>
      <div className="tiles">
        <Tile label="Time since update" value={live ? ago(live.updated).replace(' ago', '') : '?'} note={live ? time(live.updated) : 'Not readable'} />
        <Tile label="Stories" value={digits(posts.length)} note="last 7 days" />
        <Tile label="Full breakdowns" value={digits(full)} note={`${posts.length - full} of ${posts.length} stories still short`} />
        <Tile label="Refreshes" value={digits(day.length)} note={`last 24 hours: ${alone} by itself, ${day.length - alone} by hand or code change`} />
        <Tile label="Claude tokens" value={compact(sum((r) => r.tokens))} note={`${written} ${written === 1 ? 'breakdown' : 'breakdowns'}, in 24 hours`} />
      </div>
      <div className="grid">
        <section className="card">
          <h3>Breakdowns by type</h3>
          <p className="dim">Full breakdowns out of all stories. “News” and “Developer talk” are mostly waiting: a story gets its real type when its breakdown is written.</p>
          <ul className="ranked">{kinds.map((x) => (
            <li key={x.k}><span>{x.k}</span><span className="num">{x.full} of {x.all}</span><i className="rail"><b style={{ width: `${(100 * x.full) / x.all}%` }} /></i></li>
          ))}</ul>
        </section>
        <section className="card">
          <h3>Latest refreshes</h3>
          <p className="dim">Tap one to see which stories it produced</p>
          <div className="runs">{all.slice(0, more ? 40 : 8).map((x) => <RunRow key={x.run?.id ?? x.at} row={x} />)}</div>
          {!more && all.length > 8 && <button className="switch" onClick={() => setMore(true)}>Show more</button>}
        </section>
      </div>

      <div className="foot-row">
        <a className="switch" href={WORKFLOW} target="_blank" rel="noreferrer">Open the workflow page</a>
        <button className="switch" aria-pressed={off} onClick={() => { setOff(!off); setOffState(!off) }}>{off ? 'My visits on this device are not counted' : 'Don’t count my visits on this device'}</button>
        <button className="switch" onClick={onLock}>Lock this page</button>
      </div>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><article><p className="brand"><Mark /><a href="./">{NAME}</a></p><Gate /></article></StrictMode>)
