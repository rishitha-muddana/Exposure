'use client'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { AccountChart, Ownership } from './market'
import { useId, useState } from 'react'
import { ChevronRight, SlidersHorizontal, BriefcaseBusiness, Layers, ChevronDown } from 'lucide-react'
import { type Board, type Fund, type Asset, amount, pct, funds, quotes, quoteUrl } from '@/lib/dashboard'
import { D, sum, money } from '@/lib/engine'
import { useDesk, External } from './workspace'
import { Picture } from './pictograms'

export function PriceLine({
  values,
  large = false,
  point = 5,
}: {
  values: Board['history']
  large?: boolean
  point?: number
}) {
  const paint = useId().replaceAll(/[^a-z0-9]/gi, '') + 'fill'
  const xs = values.map((v) => v.toNumber())
  const min = Math.min(...xs),
    max = Math.max(...xs)
  const width = large ? 464 : 114,
    height = large ? 92 : 36
  const points = xs.map((x, i) => [
    7 + ((width - 14) * i) / (xs.length - 1),
    max === min ? height / 2 : 8 + ((max - x) * (height - 16)) / (max - min),
  ])
  const path = 'M' + points.map((p) => p.join(',')).join(' L')
  const color = large ? '#365cf4' : xs.at(-1)! < xs[0] ? '#c54960' : '#079573'
  return (
    <svg
      className={large ? 'historyline' : 'microline'}
      viewBox={'0 0 ' + width + ' ' + height}
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <linearGradient id={paint} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor={color} stopOpacity={large ? 0.22 : 0.14} />
          <stop offset={1} stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      {large &&
        [16, 46, 76].map((y) => (
          <path key={y} d={'M6 ' + y + ' h452'} stroke="#dfe7f2" strokeDasharray="3 4" fill="none" />
        ))}
      <path
        d={path + ' L' + (width - 7) + ' ' + height + ' L7 ' + height + ' Z'}
        fill={'url(#' + paint + ')'}
      />
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth={large ? 2.8 : 1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        className="series"
        pathLength="1"
      />
      {large && (
        <>
          <path
            stroke="#6b83d2"
            strokeDasharray="3 3"
            d={'M' + points[point][0] + ' ' + points[point][1] + 'V92'}
          />
          {points.map(([x, y], i) => (
            <circle
              key={x}
              cx={x}
              cy={y}
              r={point === i ? 5 : 2.3}
              fill={point === i ? color : 'white'}
              stroke={point === i ? 'white' : color}
              strokeWidth={point === i ? 2 : 1.7}
            />
          ))}
        </>
      )}
    </svg>
  )
}

export function FundDetail({ id }: { id: Fund | 'other' }) {
  const { b, select } = useDesk()
  if (id === 'other')
    return (
      <div className="sheetbody detail">
        <h2>Other holdings</h2>
        <p>
          {amount(b.assets.other)} is included in the account total. Its composition and prices are
          unknown, so it stays fixed in the chart and adds no estimated company exposure.
        </p>
        <button className="textlink" onClick={() => select('edit')}>
          Edit numbers
        </button>
      </div>
    )
  const fund = funds[id]
  const rows = b.stocks
    .map((r) => ({ ...r, position: r.paths.find((p) => p.key === id)! }))
    .sort((a, c) => c.position.amount.cmp(a.position.amount))
  const rest = b.assets[id].minus(sum(rows.map((r) => r.position.amount)))
  return (
    <div className="sheetbody detail">
      <div>
        <h2>
          {id.toUpperCase()} · {fund.title}
        </h2>
        <div className="valuation">{money(b.assets[id])}</div>
      </div>
      <p>
        Each row shows dollars already inside this fund. For example, {amount(b.assets[id])} ×{' '}
        {pct(+rows[0].position.weight, 4, false)} is about <b>{money(rows[0].position.amount)}</b> in{' '}
        {rows[0].name}.
      </p>
      <div className="fundrows">
        {rows.map((r) => (
          <button key={r.id} onClick={() => select(r.id)}>
            <Picture id={r.id} />
            <b>{r.name}</b>
            <span>{pct(+r.position.weight, 3, false)}</span>
            <strong>{money(r.position.amount)}</strong>
            <ChevronRight />
          </button>
        ))}
        <div className="between">
          Everything else in {id.toUpperCase()}
          <b>{money(rest)}</b>
        </div>
      </div>
      <p>
        Weights from <External href={fund.url}>Vanguard’s Sep 30 filing</External>, published Nov 27.
        Holdings may have changed since then. <External href={quoteUrl(id)}>Price history</External>
      </p>
    </div>
  )
}
function SecurityMark({ id }: { id: Asset }) {
  if (id === 'voo' || id === 'vug' || id === 'other')
    return <span className={'ticker ' + id}>{id === 'other' ? '…' : id.toUpperCase()}</span>
  return <Picture id={id} />
}
function Inside() {
  const { b, select } = useDesk()
  const arranged = [...b.stocks].sort((r, s) => s.base.cmp(r.base))
  const top = arranged[0].base
  const rows = arranged
  return (
    <section className="panel inside">
      <div className="between">
        <h2>
          <span className="tile purple">
            <Layers />
          </span>
          Company exposure
        </h2>
      </div>
      <div className="legend">
        <span>
          <i className="token own" />
          Direct shares
        </span>
        <span>
          <i className="token via" />
          Inside funds
        </span>
        <span>Share of portfolio</span>
      </div>
      <div className="exposures">
        {rows.map((r) => {
          const through = r.base.minus(r.direct)
          const fraction = (x: typeof r.base) =>
            top.gt(0) ? x.div(top).mul(100).toNumber() + '%' : '0%'
          return (
            <button
              key={r.id}
              onClick={() => select(r.id)}
              aria-label={
                r.name +
                ' exposure ' +
                money(r.base) +
                ', ' +
                money(r.direct) +
                ' direct and ' +
                money(through) +
                ' inside funds'
              }
            >
              <span>
                <Picture id={r.id} />
                <b>{r.name}</b>
              </span>
              <span className="portion">
                <span className="parts">
                  <i className="own" style={{ width: fraction(r.direct) }} />
                  <i className="via" style={{ width: fraction(through) }} />
                </span>
                <small>
                  {amount(r.direct)} direct + {money(through)} in funds
                </small>
              </span>
              <span className="share">{b.total.isZero() ? '—' : pct(r.share, 2, false)}</span>
              <strong>{money(r.base)}</strong>
              <ChevronRight />
            </button>
          )
        })}
      </div>

      <div className="balance">
        <div className="between">
          Eight tracked companies<b>{money(b.covered)}</b>
        </div>
        <div className="between">
          Other assets in VOO and VUG<b>{money(b.other.minus(b.assets.other))}</b>
        </div>
        {b.assets.other.gt(0) && (
          <div className="between">
            Other holdings<b>{money(b.assets.other)}</b>
          </div>
        )}
        <div className="between">
          Same portfolio total<b>{money(b.total)}</b>
        </div>
        <p>
          These dollars are already counted in Holdings. Each company uses its direct balance plus the
          September 30 fund weights. Only the eight listed companies are measured individually.
        </p>
      </div>
    </section>
  )
}
function Holdings() {
  const { b, select } = useDesk()
  return (
    <section className="panel inventory">
      <div className="between">
        <h2>Holdings</h2>
        <button className="textlink" onClick={() => select('edit')}>
          <SlidersHorizontal />
          Edit holdings
        </button>
      </div>
      <div className="invrows">
        <div>
          <span>Investment</span>
          <span>Weight</span>
          <span>Dec 11–18</span>
          <span>Dec 18 move</span>
          <span>Market value</span>
        </div>
        {b.holdings.map((h) => (
          <button key={h.id} onClick={() => select(h.id)}>
            <span>
              <SecurityMark id={h.id} />
              <span>
                <b>{h.label}</b>
                <small>
                  {h.id !== 'other' && <span className="tickertext">{h.id.toUpperCase()} · </span>}
                  {h.kind === 'Fund'
                    ? 'Exchange-traded fund'
                    : h.kind === 'Stock'
                      ? 'Individual shares'
                      : 'Composition unknown'}
                </small>
              </span>
            </span>
            <span>{pct(h.share, 1, false)}</span>
            <span>{h.id !== 'other' && <PriceLine values={quotes[h.id].map((v) => new D(v))} />}</span>
            <span className={h.change.lt(0) ? 'bad' : h.change.gt(0) ? 'good' : ''}>
              {h.id === 'other' ? (
                '—'
              ) : (
                <>
                  {money(h.change, true)}
                  <small>{pct(h.rate, 2)}</small>
                </>
              )}
            </span>
            <strong>{money(h.balance)}</strong>
            <ChevronRight />
          </button>
        ))}
        {!b.holdings.length && (
          <p>No balances entered. Use Edit holdings to add a fund or individual stock.</p>
        )}
        <div>
          <b>Portfolio total</b>
          <span>{b.total.gt(0) ? '100%' : '—'}</span>
          <span />
          <b>{b.tracked.gt(0) ? money(b.daily, true) : '—'}</b>
          <strong>{money(b.total)}</strong>
        </div>
      </div>
      <p>Daily changes use the Dec 17 and 18 closes, excluding dividends and fees.</p>
    </section>
  )
}
export function PortfolioPage() {
  const { b } = useDesk()
  const [expanded, toggle] = useState(false)
  const params = useSearchParams()
  const mode = params.get('view') === 'exposure' ? 'exposure' : 'holdings'
  function show(next: 'holdings' | 'exposure') {
    if (mode === next) return
    // The path stays as it is, because on GitHub Pages it starts with the name of the project.
    window.history.replaceState(
      null,
      '',
      location.pathname + (next === 'exposure' ? '?view=exposure' : '') + '#positions',
    )
  }
  return (
    <>
      <div className="heading">
        <h1>Portfolio</h1>
        <span className="asof">Dec 18, 2026</span>
      </div>
      <div className="portgrid">
        <AccountChart />
        <Ownership />
        <div className="positionspane">
          <div className="porttabs" id="positions">
            <button aria-pressed={mode === 'holdings'} onClick={() => show('holdings')}>
              <BriefcaseBusiness />
              Holdings <b>{b.holdings.length}</b>
            </button>
            <button aria-pressed={mode === 'exposure'} onClick={() => show('exposure')}>
              <Layers />
              Company exposure
            </button>
          </div>
          {mode === 'holdings' ? <Holdings /> : <Inside />}
        </div>
      </div>
      <button className="textlink why" aria-expanded={expanded} onClick={() => toggle(!expanded)}>
        Where do the numbers come from? <ChevronDown />
      </button>
      {expanded && (
        <p>
          The values are editable dollar amounts as of Dec 18, 2026. The chart estimates previous values
          for unchanged share counts. The portfolio uses the fund prices directly. Company exposure uses
          Vanguard’s holdings to estimate how much of each fund represents a given stock.{' '}
          <Link href="/sources" className="external">
            Check filings and price history
          </Link>
          .
        </p>
      )}
    </>
  )
}
