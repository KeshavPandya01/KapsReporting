import type { CSSProperties } from 'react'
import type { Figure as Data } from './content/schema.ts'
import { Icon } from './icons/Icon.tsx'

const order = (n: number) => ({ '--n': n }) as CSSProperties

function Body({ data }: { data: Data }) {
  switch (data.type) {
    case 'path':
      return (
        <ol className="path">
          {data.items.map((x, i) => (
            <li key={i} className={x.held ? 'held' : undefined} style={order(i)}>
              <span className="stop"><Icon id={x.icon} size={15} /></span>
              <span>{x.label}</span>
              <span className="note">{x.note}</span>
            </li>
          ))}
        </ol>
      )
    case 'tree':
      return (
        <ol className="tree">
          {data.items.map((x, i) => (
            <li key={i} style={{ ...order(data.items.length - i), paddingLeft: i * 16 }}>
              {i > 0 && <i className="elbow" />}
              {x.icon && <Icon id={x.icon} size={17} />}
              <span>{x.label}</span>
              {x.bad && <span className="bad">{x.bad}</span>}
            </li>
          ))}
        </ol>
      )
    case 'bars':
      return (
        <div className="bars">
          {data.items.map((x, i) => (
            <div key={i} style={order(i)}>
              <p>{x.icon && <Icon id={x.icon} size={17} />}<span>{x.label}</span><span className="note">{x.note}</span></p>
              <div className="track"><b className={x.bad ? 'bad' : undefined} style={{ left: `${x.from}%`, width: `${x.to - x.from}%` }} /></div>
            </div>
          ))}
          <p className="axis note"><span>{data.start}</span><span>{data.unit}</span><span>{data.end}</span></p>
        </div>
      )
    case 'lanes': {
      const w = 460 / data.slots
      return (
        <div className="lanes">
          {data.groups.map((g, k) => (
            <div key={k}>
              <p>{g.label}</p>
              <svg viewBox={`0 0 460 ${g.lanes.length * 20 - 8}`} aria-hidden="true">
                {g.lanes.map((_, l) => <rect key={l} className="bed" y={l * 20} width="460" height="12" rx="2" />)}
                <g className="sweep">
                  <rect width="460" height={g.lanes.length * 20 - 8} fill="none" />
                  {g.lanes.flatMap((slots, l) => slots.map((s) => (
                    <rect key={`${l}-${s}`} className="run" x={s * w + 1} y={l * 20} width={w - 2} height="12" rx="2" />
                  )))}
                </g>
              </svg>
            </div>
          ))}
        </div>
      )
    }
    case 'diff':
      return (
        <div className="code">
          {data.lines.map((x, i) => (
            <span key={i} className={x.sign === '-' ? 'del' : x.sign === '+' ? 'ins' : 'same'} style={order(i)}>{x.sign} {x.text}</span>
          ))}
        </div>
      )
  }
}

export function Figure({ data }: { data: Data }) {
  return <figure className="fig"><Body data={data} /><figcaption>{data.caption}</figcaption></figure>
}
