'use client'

import { useState, type CSSProperties } from 'react'
import { ArrowRight, ChevronRight } from 'lucide-react'
import { type Board, type Cost, pct, amount } from '@/lib/dashboard'
import { money } from '@/lib/engine'
import { Picture } from './pictograms'
import { useDesk, type Select } from './workspace'
function axis(b: Board) {
  const xs = b.costs.map((row) => row.delta.toNumber())
  const high = Math.max(...xs, 0),
    low = Math.min(...xs, 0)
  const raw = (high - low || 40) / 4
  const power = Math.pow(10, Math.floor(Math.log10(raw)))
  const step = ([1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => n * power >= raw) ?? 10) * power
  const top = Math.ceil(high / step),
    bottom = Math.ceil(-low / step)
  const count = top + bottom || 4
  const ticks = Array.from({ length: count + 1 }, (_, i) => ({
    value: (i - bottom) * step,
    position: (i / count) * 100,
  }))
  return { ticks, zero: (bottom / count) * 100, span: step * count }
}
export function short(value: number) {
  const x = Math.abs(value)
  return (
    (value < 0 ? '−' : '') +
    '$' +
    (x >= 1e6
      ? +(x / 1e6).toFixed(2) + 'm'
      : x >= 10000
        ? +(x / 1000).toFixed(1) + 'k'
        : +x.toPrecision(5))
  )
}
export const expenseColor: Record<Cost, string> = {
  rent: '#335ce8',
  groceries: '#04ad96',
  dining: '#8663e3',
  health: '#f6a342',
  gas: '#ff6754',
  clothing: '#48b8e7',
}
function Spending({ select }: { select: Select }) {
  const { b } = useDesk()
  const [chosen, highlight] = useState<Cost | null>(null)
  const active = b.costs.find((c) => c.id === chosen)
  const share = (n: Board['revised']) => (b.revised.gt(0) ? n.mul(100).div(b.revised).toNumber() : 0)
  const rows = [...b.costs]
    .sort((a, c) => c.after.cmp(a.after))
    .map((c) => ({ ...c, size: share(c.after) }))
  const value = active ? active.after : b.revised
  const label = active ? active.name : 'Aug 2026'
  return (
    <div
      className="spendplot"
      onMouseLeave={() => highlight(null)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) highlight(null)
      }}
    >
      <div className="wheel">
        <svg
          role="presentation"
          viewBox="0 0 200 200"
          aria-hidden="true"
          onMouseLeave={() => highlight(null)}
        >
          <circle cx="100" cy="100" r="83" fill="none" stroke="#eef1f7" strokeWidth="21" />
          {rows.map((c, i) => {
            const start = rows.slice(0, i).reduce((t, v) => t + v.size, 0)
            const gap = c.size >= 99.999 ? 0 : Math.min(0.56, c.size * 0.2)
            return c.size === 0 ? null : (
              <circle
                key={c.id}
                cx="100"
                cy="100"
                r="83"
                pathLength="100"
                transform="rotate(-90 100 100)"
                fill="none"
                stroke={expenseColor[c.id]}
                strokeWidth={chosen === c.id ? 28 : 21}
                strokeDasharray={[c.size - gap, 100 - (c.size - gap)].join(' ')}
                strokeDashoffset={-start - gap / 2}
                opacity={!chosen || chosen === c.id ? 1 : 0.31}
                onPointerEnter={() => highlight(c.id)}
                onClick={() => select(c.id)}
              />
            )
          })}
        </svg>
        <button
          type="button"
          onClick={() => select('budget')}
          aria-label="Show cost of living breakdown"
          onPointerEnter={() => highlight(null)}
        >
          <span>{label}</span>
          <strong data-long={money(value).length > 10}>{money(value)}</strong>
          <span>
            {active
              ? pct(share(active.after), 1, false) + ' of total'
              : money(b.change, true) + ' / ' + b.unit}
          </span>
        </button>
      </div>
      <div className="costkeys">
        {rows.map((c) => (
          <button
            key={c.id}
            style={{ '--category': expenseColor[c.id] } as CSSProperties}
            data-on={chosen === c.id}
            aria-label={
              c.name +
              ' ' +
              money(c.after) +
              ' per ' +
              b.period +
              ', ' +
              money(c.delta, true) +
              ' change'
            }
            onPointerEnter={() => highlight(c.id)}
            onFocus={() => highlight(c.id)}
            onClick={() => select(c.id)}
          >
            <i />
            <span>{c.name}</span>
            <b>{amount(c.after)}</b>
            <ChevronRight />
          </button>
        ))}
      </div>
    </div>
  )
}
export function Budget({ select }: { select: Select }) {
  const { b } = useDesk()
  const [change, set] = useState(false)
  return (
    <section className="panel chart spending" aria-label="Spending">
      <div className="between">
        <h2>{b.annual ? 'Yearly' : 'Monthly'} budget</h2>
        <div className="switcher" role="group" aria-label="Budget chart">
          <button onClick={() => set(false)} aria-pressed={!change}>
            Spending
          </button>
          <button onClick={() => set(true)} aria-pressed={change}>
            Change
          </button>
        </div>
      </div>
      {change ? <CostBars select={select} /> : <Spending select={select} />}
      <div className="chartfoot">
        <span>
          Aug 2025 <b>{amount(b.spending)}</b>
          <ArrowRight /> Aug 2026 <b>{amount(b.revised)}</b>
        </span>
        <button onClick={() => select('budget')} className="textlink">
          See math <ChevronRight />
        </button>
      </div>
    </section>
  )
}
function CostBars({ select }: { select: Select }) {
  const { b } = useDesk()
  const { ticks, zero, span } = axis(b)
  return (
    <div
      className="bars"
      role="group"
      aria-label={'Estimated change per ' + b.period + ' at August 2026 prices'}
    >
      <div className="axis" aria-hidden>
        {ticks.map((t) => (
          <div
            key={t.position}
            className={t.value === 0 ? 'tick baseline' : 'tick'}
            style={{ bottom: t.position + '%' }}
          >
            <span>{short(t.value)}</span>
          </div>
        ))}
      </div>
      {b.costs.map((r) => {
        const x = r.delta.toNumber(),
          height = (Math.abs(x) / span) * 100
        const bottom = x < 0 ? zero - height : zero
        return (
          <button
            key={r.id}
            onClick={() => select(r.id)}
            className={'barcol ' + (x < 0 ? 'down' : '')}
            aria-label={r.name + ' ' + money(r.delta, true) + ' per ' + b.period + ' · Show math'}
          >
            <span className="plot">
              <span className="column" style={{ height: height + '%', bottom: bottom + '%' }} />
              <span
                className="barlabel"
                style={
                  x >= 0
                    ? { bottom: 'calc(' + (bottom + height) + '% + 5px)' }
                    : { top: 'calc(' + (100 - bottom) + '% + 4px)' }
                }
              >
                {Math.abs(x) >= 1000 ? short(x) : money(r.delta)}
              </span>
            </span>
            <span className="xlabel">
              <Picture id={r.id} />
              {r.name}
            </span>
          </button>
        )
      })}
    </div>
  )
}
