'use client'
import Link from 'next/link'
import { useId, useState, type CSSProperties } from 'react'
import { ArrowRight, ArrowUpRight, ArrowDownRight, ChevronDown, ChevronRight } from 'lucide-react'
import {
  type Stock,
  type Board,
  benchmark,
  priceWindow,
  amount,
  pct,
  sessions,
  day,
} from '@/lib/dashboard'
import { D, money, sum } from '@/lib/engine'
import { useDesk } from './workspace'
import { storyFor } from '@/lib/stories'
import { useSearchParams } from 'next/navigation'

function axisLabel(n: number, returns: boolean) {
  if (returns) return pct(n, 1, false)
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    minimumFractionDigits: 0, // without this, some browsers write $100.0K and others $100K
    maximumFractionDigits: Math.abs(n) < 1000 ? 2 : 1,
  }).format(n)
}
function Plot({
  b,
  returns,
  at,
  set,
}: {
  b: Board
  returns: boolean
  at: number
  set: (v: number) => void
}) {
  const paint = useId().replace(/[^a-z0-9]/gi, '') + 'blue'
  const compare = benchmark(b)
  const portfolio = returns
    ? compare.portfolio.map((v) => v?.toNumber() ?? 0)
    : b.history.map((v) => v.toNumber())
  const ref = returns ? compare.fund.map((d) => d.toNumber()) : []
  const hi = Math.max(...portfolio, ...ref),
    lo = Math.min(...portfolio, ...ref)
  const y = (v: number) => (hi === lo ? 50 : 7 + ((hi - v) / (hi - lo)) * 84)
  const x = (i: number) => (100 * i) / (sessions.length - 1)
  const line = (data: number[]) => 'M' + data.map((v, i) => x(i) * 5 + ',' + y(v)).join(' L')
  const ticks = lo === hi ? [hi] : [hi, returns ? 0 : (lo + hi) / 2, lo]
  return (
    <div
      className="marketplot"
      onMouseLeave={() => set(5)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set(5)
      }}
      role="group"
      aria-label={returns ? 'Price returns since December 11' : 'Portfolio closing value'}
    >
      <div className="plotarea">
        {ticks.map((t) => (
          <span key={t} aria-hidden="true" className="priceguide" style={{ top: y(t) + '%' }}>
            <span>{axisLabel(t, returns)}</span>
          </span>
        ))}
        <svg viewBox="0 0 500 100" aria-hidden preserveAspectRatio="none" key={String(returns)}>
          <defs>
            <linearGradient id={paint} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#3262ff" stopOpacity=".20" />
              <stop offset="1" stopColor="#3262ff" stopOpacity=".01" />
            </linearGradient>
          </defs>
          {!returns && <path d={line(portfolio) + ' V100 H0 Z'} fill={'url(#' + paint + ')'} />}
          <path
            d={line(portfolio)}
            pathLength="1"
            className="marketline"
            stroke="#2f5bf7"
            strokeWidth="2.7"
            vectorEffect="non-scaling-stroke"
            fill="none"
            strokeLinejoin="round"
          />
          {returns && (
            <path
              d={line(ref)}
              stroke="#038873"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              fill="none"
              strokeLinejoin="round"
              strokeDasharray="5 4"
            />
          )}
        </svg>
        <span className="crosshair" aria-hidden style={{ left: x(at) + '%' }} />
        {portfolio.map((v, i) => (
          <span
            key={i}
            className="pricepoint"
            data-active={i === at}
            style={{ left: x(i) + '%', top: y(v) + '%' }}
          />
        ))}
        {returns && (
          <span
            className="pricepoint samplefund"
            data-active="true"
            style={{ left: x(at) + '%', top: y(ref[at]) + '%' }}
          />
        )}
        <div
          className="pricedates"
          onPointerMove={(e) => {
            if (e.pointerType === 'mouse') return
            const box = e.currentTarget.getBoundingClientRect()
            const nearest = Math.round(((e.clientX - box.left) / box.width) * (sessions.length - 1))
            set(Math.max(0, Math.min(sessions.length - 1, nearest)))
          }}
        >
          {sessions.map((date, i) => (
            <button
              type="button"
              key={date}
              aria-label={
                day(date) +
                ' portfolio ' +
                (returns
                  ? 'return ' + pct(portfolio[i], 2) + ', VOO ' + pct(ref[i], 2)
                  : 'value ' + money(b.history[i]))
              }
              aria-pressed={i === at}
              onPointerEnter={() => set(i)}
              onFocus={() => set(i)}
              onClick={(e) => {
                if (e.detail === 0) set(i)
              }}
              onKeyDown={(e) => {
                if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
                e.preventDefault()
                const next =
                  e.key === 'Home'
                    ? 0
                    : e.key === 'End'
                      ? 5
                      : Math.min(5, Math.max(0, i + (e.key === 'ArrowLeft' ? -1 : 1)))
                e.currentTarget.parentElement?.querySelectorAll('button')[next].focus()
              }}
            >
              {day(date)}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
export function AccountChart() {
  const { b, select } = useDesk()
  const [at, set] = useState(5)
  const [mode, show] = useState(false)
  const returns = mode && b.tracked.gt(0)
  const value = b.history[at],
    base = b.history[Math.max(0, at - 1)]
  const change = value.minus(base)
  const ratio = base.gt(b.assets.other) ? change.mul(100).div(base) : null
  const comparison = benchmark(b)
  const rate = comparison.portfolio[at] ?? new D(0)
  const funds = b.holdings.filter((h) => h.kind === 'Fund')
  const stocks = b.holdings.filter((h) => h.kind === 'Stock')
  const held = (items: Board['holdings']) => amount(sum(items.map((h) => h.history[at])))
  return (
    <section className="panel account" aria-label="Portfolio value">
      <div className="between">
        <h2>{returns ? 'Price return' : 'Portfolio value'}</h2>
        <div className="switcher" role="group" aria-label="Portfolio chart">
          <button aria-pressed={!returns} onClick={() => show(false)}>
            Value
          </button>
          <button aria-pressed={returns} disabled={!b.tracked.gt(0)} onClick={() => show(true)}>
            vs. VOO
          </button>
        </div>
      </div>
      <div className="marketread" aria-live="polite">
        <div className="valuation">{returns ? pct(rate, 2) : money(value)}</div>
        <div className="daily">
          {returns ? (
            <>
              <span className="legendprice">Portfolio</span>
              <span className="legendprice refprice">VOO {pct(comparison.fund[at], 2)}</span>
              <span>{at ? 'Dec 11 – ' + day(sessions[at]) : 'Dec 11 start'}</span>
            </>
          ) : (
            <>
              {at > 0 && ratio && (
                <b className={change.lt(0) ? 'bad' : 'good'}>
                  {change.lt(0) ? <ArrowDownRight /> : <ArrowUpRight />}
                  {money(change, true)} ({pct(ratio, 2)})
                </b>
              )}
              <span>
                {day(sessions[at])}
                {at > 0 && ratio ? ' vs ' + day(sessions[at - 1]) : ' close'}
              </span>
            </>
          )}
        </div>
      </div>
      <Plot at={at} set={set} returns={returns} b={b} />
      <div className="chartfoot positionfoot">
        <div className="fundkey">
          {funds.length > 0 && (
            <span>
              <i className="via" />
              {funds.length} {funds.length === 1 ? 'fund' : 'funds'} <b>{held(funds)}</b>
            </span>
          )}
          {stocks.length > 0 && (
            <span>
              <i className="own" />
              {stocks.length} {stocks.length === 1 ? 'stock' : 'stocks'} <b>{held(stocks)}</b>
            </span>
          )}
          {b.assets.other.gt(0) && (
            <span>
              Other <b>{amount(b.assets.other)}</b>
            </span>
          )}
          {!b.holdings.length && (
            <button className="textlink" onClick={() => select('edit')}>
              Add holdings
            </button>
          )}
        </div>
        <Link className="textlink" href="/portfolio#positions">
          View holdings <ChevronRight />
        </Link>
      </div>
    </section>
  )
}
function MiniPlot({ series }: { series: Board['history'] }) {
  const v = series.map((d) => d.toNumber())
  const hi = Math.max(...v),
    lo = Math.min(...v)
  const points = v.map((n, i) => [
    (i * 100) / (v.length - 1),
    hi === lo ? 15 : 3 + ((hi - n) / (hi - lo)) * 24,
  ])
  return (
    <svg aria-hidden viewBox="0 0 100 30" preserveAspectRatio="none">
      <polyline
        points={points.map((p) => p.join(',')).join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        vectorEffect="non-scaling-stroke"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
export function MarketTiles() {
  const { b, select } = useDesk()
  const [week, choose] = useState(true)
  const [active, focus] = useState<Stock | null>(null)
  const selected = b.stocks.find((r) => r.id === active)
  const maxMove = Math.max(...b.stocks.map((r) => r.rate.abs().toNumber()), 0.01)
  return (
    <section className="panel tilemarket">
      <div className="between">
        <h2>Stock exposure</h2>
        <div className="switcher" role="group" aria-label="Stock price change">
          <button aria-label="One day" aria-pressed={!week} onClick={() => choose(false)}>
            1D
          </button>
          <button aria-label="One week" aria-pressed={week} onClick={() => choose(true)}>
            1W
          </button>
        </div>
      </div>
      <div
        className="marketgrid"
        onMouseLeave={() => focus(null)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) focus(null)
        }}
      >
        {b.stocks.map((r) => {
          const { rate, series } = priceWindow(r.id, week)
          const tone = Math.min(1, rate.abs().toNumber() / (week ? 12 : 5))
          return (
            <button
              aria-label={r.name + ' exposure ' + money(r.base) + ', price change ' + pct(rate, 2)}
              key={r.id}
              onClick={() => select(week ? `week-${r.id}` : r.id)}
              onFocus={() => focus(r.id)}
              onPointerEnter={() => focus(r.id)}
              className={rate.lt(0) ? 'loss' : 'gain'}
              style={{ '--tone': (0.46 + tone * 0.54).toFixed(3) } as CSSProperties}
            >
              <span>
                <b>{r.id.toUpperCase()}</b>
                <strong>{pct(rate, 2)}</strong>
              </span>
              {week ? (
                <MiniPlot series={series} />
              ) : (
                <span className="movebar">
                  <i style={{ width: (rate.abs().toNumber() / maxMove) * 100 + '%' }} />
                </span>
              )}
              <span className="stockvalue">{money(r.base)}</span>
            </button>
          )
        })}
      </div>
      <div className="chartfoot">
        <span>
          {selected ? (
            <>
              {selected.name} <b>{pct(selected.share, 2, false)}</b> of portfolio
            </>
          ) : (
            <>Price change {week ? 'Dec 11–18' : 'Dec 17–18'}</>
          )}
        </span>
        <Link href="/portfolio?view=exposure#positions" className="textlink">
          Ownership <ChevronRight />
        </Link>
      </div>
    </section>
  )
}

// Angles, including the space between ticks, are proportional to each holding.
// Keep one tick even for a position smaller than 1/110 of the total.
function arc(start: number, end: number) {
  const point = (fraction: number) => {
    const angle = ((132 + 276 * fraction) * Math.PI) / 180
    return [106 + 89 * Math.cos(angle), 106 + 89 * Math.sin(angle)].map((v) => v.toFixed(4)).join(' ')
  }
  return 'M' + point(start) + ' A89 89 0 ' + ((end - start) * 276 > 180 ? 1 : 0) + ' 1 ' + point(end)
}

export function Ownership() {
  const { b, select } = useDesk()
  const initial = useSearchParams().get('company')?.toLowerCase()
  const [id, pick] = useState<Stock | null>(null)
  const r =
    b.stocks.find((s) => s.id === (id ?? initial)) ??
    b.stocks.reduce((a, s) => (s.base.gt(a.base) ? s : a))
  const symbol = r.id.toUpperCase()
  const funds = sum(r.paths.map((p) => p.amount))
  const [pinned, pin] = useState<number>()
  const [over, hover] = useState<number>()
  const active = over ?? pinned
  const parts = [
    { name: 'Direct shares', value: r.direct, color: '#3159ed' },
    ...r.paths.map((p) => ({
      name: 'Via ' + p.key.toUpperCase(),
      value: p.amount,
      color: p.key === 'voo' ? '#009a83' : '#895bd8',
    })),
  ]
  const split = parts.map((p, i) => {
    const start = r.base.isZero()
      ? 0
      : sum(parts.slice(0, i).map((item) => item.value))
          .div(r.base)
          .toNumber()
    const fraction = r.base.isZero() ? 0 : p.value.div(r.base).toNumber()
    return { ...p, start, fraction }
  })
  const chosen = active === undefined ? undefined : split[active]
  const source = active === undefined ? undefined : r.paths[active - 1]
  const story = storyFor(r.id)
  return (
    <section className="panel ownership" aria-label="Position breakdown">
      <div className="between">
        <h2>Position breakdown</h2>
        <label className="issuerchoice">
          <select
            aria-label="Choose a company"
            value={r.id}
            onChange={(e) => {
              pick(e.target.value as Stock)
              pin(undefined)
              hover(undefined)
            }}
          >
            {b.stocks.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
          <ChevronDown />
        </label>
      </div>
      <div className="position-split">
        <div className="position-dial">
          <svg
            key={r.id}
            viewBox="0 0 212 186"
            fill="none"
            aria-hidden="true"
            onPointerLeave={() => hover(undefined)}
          >
            {r.base.isZero() && (
              <path
                d={arc(0, 1)}
                stroke="#dae2ee"
                pathLength={110}
                strokeDasharray=".69 .31"
                strokeWidth={20}
              />
            )}
            {split.map((p, i) => {
              if (!p.fraction) return null
              const n = Math.max(1, Math.round(110 * p.fraction))
              const gap = Math.min(0.005, p.fraction * 0.04)
              return (
                <path
                  key={p.name}
                  d={arc(p.start + gap, p.start + p.fraction - gap)}
                  pathLength={n - 0.31}
                  strokeDasharray=".69 .31"
                  stroke={p.color}
                  strokeWidth={active === i ? 28 : 20}
                  opacity={chosen && active !== i ? 0.22 : 1}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse') hover(i)
                  }}
                  onClick={() => {
                    hover(undefined)
                    pin(pinned === i ? undefined : i)
                  }}
                />
              )
            })}
          </svg>
          <button
            className="dest"
            onClick={() => select(r.id)}
            aria-label={'See math for ' + symbol + ' exposure, ' + money(r.base)}
          >
            <span>
              {symbol} <ArrowRight />
            </span>
            <b data-long={money(r.base).length > 10}>{money(r.base)}</b>
            <span>{b.total.isZero() ? 'No holdings' : pct(r.share, 2, false) + ' of portfolio'}</span>
          </button>
        </div>
        <div className="sourceside" role="group" aria-label={'Sources of your ' + symbol + ' position'}>
          {split.map((p, i) => (
            <button
              key={p.name}
              aria-pressed={pinned === i}
              data-active={active === i}
              style={{ '--series': p.color } as CSSProperties}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') hover(i)
              }}
              onPointerLeave={() => hover(undefined)}
              onClick={() => {
                hover(undefined)
                pin(pinned === i ? undefined : i)
              }}
            >
              <i aria-hidden="true" />
              <span>{p.name}</span>
              <b>{money(p.value)}</b>
              <small>{r.base.isZero() ? '—' : pct(p.fraction * 100, 1, false)}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="chartfoot">
        <span aria-live="polite">
          {source ? (
            <>
              {source.key.toUpperCase()} holds {pct(new D(source.weight), 3, false)} in {symbol}
            </>
          ) : chosen ? (
            <>
              Direct shares <b>{money(r.direct)}</b>
            </>
          ) : (
            <>
              Through funds <b>{money(funds)}</b>
            </>
          )}
        </span>
        <button className="textlink" onClick={() => select(`story-${story.id}`)}>
          {symbol} estimate <ChevronRight />
        </button>
      </div>
    </section>
  )
}
