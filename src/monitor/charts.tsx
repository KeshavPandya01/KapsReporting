import { useState, type ReactNode } from 'react'
import { ago } from '../ago.ts'
import type { Named, Traffic } from './health.ts'

export const Tile = ({ label, value, note }: { label: string; value: string; note: string }) => (
  <div className="tile"><p>{label}</p><strong>{value}</strong><p className="dim">{note}</p></div>
)

const Card = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => (
  <section className="card"><h3>{title}</h3>{note && <p className="dim">{note}</p>}{children}</section>
)

/** Columns with one readout line above them, so it works the same for a mouse, a finger and the keyboard. */
export function Columns({ data, unit, empty }: { data: { name: string; tick?: string; count?: number }[]; unit: string; empty: string }) {
  const top = Math.max(1, ...data.map((d) => d.count ?? 0)), best = data.findIndex((d) => d.count === top)
  const [at, setAt] = useState<number>()
  const shown = data[at ?? best]
  return (
    <div onPointerLeave={() => setAt(undefined)}>
      <p className="readout">{shown ? shown.count === undefined ? `${shown.name}: not counted yet` : <><strong>{shown.count}</strong> {unit}, {shown.name}{at === undefined && <span className="dim"> (the most)</span>}</> : <span className="dim">{empty}</span>}</p>
      <div className="columns">
        {data.map((d, n) => (
          <button key={n} aria-label={`${d.name}: ${d.count === undefined ? 'not counted yet' : `${d.count} ${unit}`}`} className={n === at ? 'on' : undefined} onPointerEnter={() => setAt(n)} onFocus={() => setAt(n)} onClick={() => setAt(n)}>
            <span className="plot"><b style={{ height: `${(100 * (d.count ?? 0)) / top}%` }} /></span>
            <span className="tick">{d.tick ?? ''}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export function Ranked({ list, empty }: { list: (Named & { href?: string })[]; empty: string }) {
  if (!list.length) return <p className="empty dim">{empty}</p>
  const top = Math.max(1, ...list.map((x) => x.count))
  return (
    <ul className="ranked">{list.map((x, n) => (
      <li key={n}><span>{x.href ? <a href={x.href} target="_blank" rel="noreferrer">{x.name}</a> : x.name}</span><span className="num">{x.count}</span><i className="rail"><b style={{ width: `${(100 * x.count) / top}%` }} /></i></li>
    ))}</ul>
  )
}

const SCREENS: Record<string, string> = { '/home': 'Home', '/browse': 'Browse', '/search': 'Search', '/saved': 'Saved' }
const ACTIONS: Record<string, string> = { save: 'Saved a story', share: 'Shared a story', installed: 'Installed the app', 'browsed-10-stories': 'Swiped through 10 stories', 'browsed-25-stories': 'Swiped through 25 stories', 'news-did-not-load': 'The news didn’t load' }
/** The day the app started counting people. Earlier visits are known only as screens and stories. */
const BEGAN = '2026-12-31'
const day = (d: string, long = false) => new Intl.DateTimeFormat('en-GB', { weekday: 'short', ...(long && { day: 'numeric', month: 'short' }), timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`))
const clock = (h: number) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`

export function Visits({ traffic: t, dashboard }: { traffic?: Traffic; dashboard: string }) {
  if (!t?.at) {
    return (
      <>
        <h2>Readers</h2>
        <Card title="Visits aren’t connected yet" note={t?.problem ? `Why: ${t.problem}.` : 'Add a GoatCounter key as the repository secret GOATCOUNTER_KEY. The numbers appear here after the next refresh.'}>
          <p><a href={dashboard} target="_blank" rel="noreferrer">Open GoatCounter</a></p>
        </Card>
      </>
    )
  }
  const stories = t.pages.filter((p) => !p.event && p.path.startsWith('/story/'))
  const sum = (l: { count: number }[]) => l.reduce((n, x) => n + x.count, 0)
  const p = t.people, now = p?.days.at(-1) ?? { day: BEGAN, count: 0, fresh: 0 }
  const monday = new Date(Date.parse(now.day) - ((new Date(now.day).getUTCDay() + 6) % 7) * 86_400_000).toISOString().slice(0, 10)
  const of = (names: Record<string, string>) => t.pages.flatMap((p) => (names[p.path] ? [{ name: names[p.path]!, count: p.count }] : []))
  return (
    <>
      <h2>Readers</h2>
      <p className="dim">Updated {ago(t.at)}, and again at every refresh. One person here means one phone or browser. <a href={dashboard} target="_blank" rel="noreferrer">See live numbers on GoatCounter</a></p>
      {t.problem && <p className="mark">The latest numbers couldn’t be read: {t.problem}.</p>}
      <div className="tiles">
        <Tile label="People today" value={p ? String(now.count) : '–'} note={p ? now.count ? `${now.fresh} new, ${Math.max(0, now.count - now.fresh)} came back` : 'nobody yet' : 'after the next refresh'} />
        <Tile label="People this week" value={p ? String(p.week) : '–'} note={monday < BEGAN ? 'since 31 December' : 'since Monday'} />
        <Tile label="People so far" value={p ? String(p.ever) : '–'} note="since counting began, 31 December" />
        <Tile label="Story opens" value={String(sum(stories))} note={`${stories.length} different stories, last 7 days`} />
        <Tile label="Saved or shared" value={String(sum(t.pages.filter((x) => x.path === 'save' || x.path === 'share')))} note="last 7 days" />
      </div>
      <div className="grid">
        <Card title="People by day" note={(p?.days[0]?.day ?? '') < BEGAN ? 'Counting people began on 31 December. Earlier visits are in the other charts.' : 'Each phone or browser counts once a day'}><Columns unit="people" empty="Nobody has been counted yet" data={(p?.days ?? []).map((d) => ({ name: day(d.day, true), tick: day(d.day), count: d.day < BEGAN ? undefined : d.count }))} /></Card>
        <Card title="Activity by time of day" note={`Last 7 days together: ${sum(t.days)} times someone opened a screen or story, saved or shared`}><Columns unit="times" empty="No activity yet" data={t.hours.map((count, h) => ({ name: `${clock(h)} to ${clock((h + 1) % 24)}`, tick: h % 6 ? '' : clock(h), count }))} /></Card>
      </div>
      <div className="grid">
        <div className="stack">
          <Card title="Most opened stories" note="Last 7 days"><Ranked empty="No story has been opened yet." list={stories.slice(0, 8).map((p) => ({ name: p.title || p.path, count: p.count, href: /^\/story\/[a-z0-9-]+$/.test(p.path) ? `./#${p.path.slice(7)}` : undefined }))} /></Card>
          <Card title="Phones and computers" note="Home opens in the last 7 days"><Ranked empty="No visits yet." list={t.systems} /></Card>
          <Card title="Countries" note="Home opens in the last 7 days"><Ranked empty="No visits yet." list={t.places} /></Card>
        </div>
        <div className="stack">
          <Card title="Screens" note="Times opened in the last 7 days"><Ranked empty="No visits yet." list={of(SCREENS)} /></Card>
          <Card title="What readers did" note="Last 7 days"><Ranked empty="Nothing yet." list={of(ACTIONS)} /></Card>
          <Card title="Browsers" note="Home opens in the last 7 days"><Ranked empty="No visits yet." list={t.browsers} /></Card>
          <Card title="Where they came from" note="Home opens in the last 7 days. Many apps, such as WhatsApp, don’t say"><Ranked empty="No visits yet." list={t.from.map((x) => ({ ...x, name: /^\(?unknown\)?$/i.test(x.name) ? 'Opened directly, or not known' : x.name }))} /></Card>
        </div>
      </div>
    </>
  )
}
