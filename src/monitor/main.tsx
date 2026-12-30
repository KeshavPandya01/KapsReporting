import { StrictMode, useEffect, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import type { Edition, Written } from '../content/schema.ts'
import type { Live } from '../content/live.ts'
import { ago } from '../ago.ts'
import { Mark, NAME } from '../Brand.tsx'
import { dashboard, isOff, setOff } from '../count.ts'
import { toPosts } from '../post.ts'
import { problems, rows, type Line, type Refresh, type Row, type Run } from './health.ts'
import { unseal, type Box } from './lock.ts'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-600.css'
import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import '../styles.css'

const REPO = 'KeshavPandya01/KapsReporting'
const WORKFLOW = `https://github.com/${REPO}/actions/workflows/live.yml`
const BY: Record<string, string> = { timer: 'By itself', schedule: 'By itself', workflow_dispatch: 'By hand', push: 'Code change' }
const time = (at: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(at))
const digits = (n: number) => n.toLocaleString('en-IN')

type Data = { live?: Live; posts: { kind: string; when?: string }[]; refreshes: Refresh[]; runs?: Run[] }
const get = (f: string) => fetch(`content/${f}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : undefined)).catch(() => undefined)
const KEY = 'monitor-password'
const remembered = () => { try { return localStorage.getItem(KEY) ?? '' } catch { return '' } }
const remember = (p: string) => { try { if (p) localStorage.setItem(KEY, p); else localStorage.removeItem(KEY) } catch { /* private window: ask again next time */ } }

/** The history, 'none' when the site has no locked history yet, or undefined for a wrong password. */
async function open(password: string): Promise<Refresh[] | 'none' | undefined> {
  const box = await get('status.json') as Box | undefined
  if (!box?.data) return 'none'
  const text = await unseal(box, password)
  return text === undefined ? undefined : JSON.parse(text).refreshes
}

async function load(password: string): Promise<Data> {
  const [live, written, status, index, runs] = await Promise.all([get('live.json') as Promise<Live | undefined>, get('written.json'), open(password), get('index.json'),
    fetch(`https://api.github.com/repos/${REPO}/actions/runs?per_page=50`).then((r) => (r.ok ? r.json() : undefined)).catch(() => undefined)])
  const editions = (await Promise.all(((index?.days ?? []) as string[]).filter((d) => Date.now() - Date.parse(d) < 7 * 86_400_000).map((d) => get(`${d}.json`)))).filter(Boolean) as Edition[]
  return {
    live, refreshes: Array.isArray(status) ? status : [], posts: toPosts(editions, live?.items ?? [], (written?.items ?? []) as Written[]),
    runs: runs?.workflow_runs,
  }
}

const Stories = ({ title, list }: { title: string; list?: Line[] }) => (list?.length ? (
  <><h3>{title}, {list.length}</h3><ul>{list.map((x, n) => <li key={n}>{x.id ? <a href={`./#${x.id}`} target="_blank" rel="noreferrer">{x.title}</a> : x.title}{x.why && <span className="dim">. {x.why}</span>}</li>)}</ul></>
) : null)

function RunRow({ row: { at, by, run, refresh: r, result, bad } }: { row: Row }) {
  const number = run?.run_number ?? r?.run?.number, link = run?.html_url ?? (r?.run && `https://github.com/${REPO}/actions/runs/${r.run.id}`)
  return (
    <details>
      <summary><span>{time(at)}<span className="dim">{BY[by] ?? by}</span></span><span className={bad ? 'mark' : undefined}>{result}</span></summary>
      {link && <p><a href={link} target="_blank" rel="noreferrer">Open run {number} on GitHub</a></p>}
      {r && <p>{r.stories} reports from {r.sources - r.failed.length} of {r.sources} sources{r.tokens ? `, ${digits(r.tokens)} Claude tokens` : ''}.</p>}
      {r && <><Stories title="Breakdowns written" list={r.wrote} /><Stories title="New in the feed" list={r.fresh} /><Stories title="Left out" list={r.left} /><Stories title="Kept short, facts not confirmed" list={r.unsure} /></>}
      {!!r?.failed.length && <><h3>Sources not readable</h3><ul>{r.failed.map((f) => <li key={f}>{f}</li>)}</ul></>}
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
    if (Array.isArray(got)) { remember(p); setPassword(p); setState('in') } else { if (!got) remember(''); setState(got === 'none' ? 'none' : 'wrong') }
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
  useEffect(() => {
    const go = () => { if (!document.hidden) load(password).then(setData) }
    go()
    const t = setInterval(go, 5 * 60_000)
    return () => clearInterval(t)
  }, [password])
  if (!data) return <p className="dim">Checking</p>
  const { live, posts, refreshes } = data
  const wrong = problems(refreshes, live?.updated, data.runs?.filter((r) => r.conclusion === 'failure' && Date.now() - Date.parse(r.created_at) < 86_400_000).length ?? 0)
  const full = posts.filter((p) => p.when).length
  const kinds = [...new Set(posts.map((p) => p.kind))].map((k) => { const all = posts.filter((p) => p.kind === k); return { k, all: all.length, full: all.filter((p) => p.when).length } }).sort((a, b) => b.all - a.all)
  const day = refreshes.filter((r) => Date.now() - Date.parse(r.at) < 86_400_000)
  const sum = (f: (r: Refresh) => number | undefined) => day.reduce((n, r) => n + (f(r) ?? 0), 0)
  return (
    <>
      <h1 className={wrong.length ? 'mark' : undefined}>{wrong.length ? `${wrong.length} ${wrong.length === 1 ? 'thing needs' : 'things need'} attention` : 'Everything is working'}</h1>
      {wrong.length > 0 && <ul>{wrong.map((p) => <li key={p.what}><strong>{p.what}</strong> {p.todo}</li>)}</ul>}
      {!data.runs && <p className="dim">GitHub didn’t answer, so failed refreshes can’t be shown right now.</p>}

      <h2>Readers</h2>
      {dashboard
        ? <p>Visits by hour, countries, devices and the most opened stories are on <a href={dashboard} target="_blank" rel="noreferrer">your traffic page</a>.</p>
        : <p>Traffic counting isn’t switched on yet. It needs a free GoatCounter account name.</p>}
      <p><button className="switch" aria-pressed={off} onClick={() => { setOff(!off); setOffState(!off) }}>{off ? 'My visits on this device are not counted' : 'Don’t count my visits on this device'}</button></p>

      <h2>News</h2>
      <dl className="time">
        <div><dt>Last updated</dt><dd>{live ? `${ago(live.updated)}, ${time(live.updated)}` : 'Not readable'}</dd></div>
        <div><dt>Stories</dt><dd>{posts.length} from the last 7 days</dd></div>
        <div><dt>Full breakdowns</dt><dd>{full} of {posts.length}</dd></div>
        <div><dt>Refreshes</dt><dd>{day.length} in the last 24 hours, {day.filter((r) => BY[r.by] === 'By itself').length} started by itself</dd></div>
        <div><dt>Claude</dt><dd>{digits(sum((r) => r.tokens))} new tokens for {sum((r) => r.written)} breakdowns in the last 24 hours</dd></div>
      </dl>
      <p><a href={WORKFLOW} target="_blank" rel="noreferrer">Open the workflow page</a></p>

      <h2>Breakdowns by type</h2>
      <table><thead><tr><th>Type</th><th>Stories</th><th>Full</th></tr></thead>
        <tbody>{kinds.map((x) => <tr key={x.k}><td>{x.k}</td><td>{x.all}</td><td>{x.full}</td></tr>)}</tbody></table>

      <h2>Latest refreshes</h2>
      <p className="dim">Tap one to see which stories it produced.</p>
      <div className="runs">{rows(refreshes, data.runs ?? []).slice(0, 40).map((x) => <RunRow key={x.run?.id ?? x.at} row={x} />)}</div>
      <p><button className="switch" onClick={onLock}>Lock this page</button></p>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><article><p className="brand"><Mark /><a href="./">{NAME}</a></p><Gate /></article></StrictMode>)
