'use client'
import { useMemo, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, ChevronDown, ChartNoAxesColumn, X, ScanText } from 'lucide-react'
import { companies, stockIds, day, pct, type Holding, type Stock } from '@/lib/dashboard'
import { money } from '@/lib/engine'
import { impact, observed, outlook, validation } from '@/lib/outlook'
import { type Estimate, minSessions } from '@/lib/outlook-model'
import { type Article, type PressItem, storyFor } from '@/lib/stories'
import { useDesk, External } from './workspace'

const color = (move: number) => (move > 0 ? 'rise' : move < 0 ? 'fall' : 'flat')
export function ForecastLine({
  row,
  article,
  compact = false,
  range = false,
}: {
  row: Holding
  article: PressItem
  compact?: boolean
  range?: boolean
}) {
  const { estimate: e } = useMemo(() => outlook(row.id, article.title), [row.id, article.title])
  if (!e)
    return (
      <span className="quietmodel">
        {compact ? row.id.toUpperCase() + ' · ' + money(row.base) + ' held · ' : ''}Too few matches to
        estimate
      </span>
    )
  const actual = observed(row.id, article.date)
  const horizon = actual ? day(actual.date) : 'Next session'
  if (range)
    return (
      <span className="signalline midrange">
        <span className="horizon">Middle 50% of {e.outcomes.length} moves</span>
        <span className="shift">
          <span className={color(e.low)}>{pct(e.low, 2)}</span>to
          <span className={color(e.high)}>{pct(e.high, 2)}</span>
        </span>
        <span className="horizon">Portfolio impact</span>
        <span className="shift">
          {money(impact(row, e.low), true)} to {money(impact(row, e.high), true)}
        </span>
      </span>
    )
  return (
    <span className={'signalline ' + (compact ? 'single' : '')}>
      <span className="horizon">
        {compact ? row.id.toUpperCase() + ' · ' : ''}
        {horizon} · Model estimate
      </span>
      <span className={'shift ' + color(e.mean)}>
        {pct(e.mean, 2)} <ArrowRight />
        {money(impact(row, e.mean), true)}
      </span>
      {!compact && (
        <span className="confidenceline">
          <span>
            Low confidence · {e.up} of {e.outcomes.length} rose
          </span>
          <svg className="matchticks" width={3 * e.outcomes.length} height="11" aria-hidden>
            {Array.from({ length: e.outcomes.length }, (_, i) => (
              <rect
                key={i}
                x={i * 3}
                width="2"
                rx="1"
                y={i < e.down ? 3 : 0}
                height="8"
                fill={i < e.down ? '#d85b6a' : i >= e.outcomes.length - e.up ? '#098873' : '#8895aa'}
                style={{ animationDelay: i * 16 + 'ms' }}
              />
            ))}
          </svg>
        </span>
      )}
    </span>
  )
}

// Horizontal position is rank, height is the observed return. Never interpolate a future price path.
function History({
  estimate: e,
  row,
  select,
}: {
  estimate: Estimate
  row: Holding
  select: (move: number) => void
}) {
  const [inspect, setInspect] = useState<number>()
  const sorted = [...e.outcomes].sort((a, b) => a.move - b.move)
  const max = Math.max(0.01, ...sorted.map((o) => Math.abs(o.move)))
  const sample = inspect === undefined ? null : sorted[inspect]
  const n = sorted.length
  return (
    <div className="matchchart">
      <div className="matchkey">
        <span>
          {row.id.toUpperCase()} after {n} similar headlines
        </span>
        <span>
          {e.up} up · {e.down} down{n - e.up - e.down > 0 ? ' · ' + (n - e.up - e.down) + ' flat' : ''}
        </span>
      </div>
      <div
        className="outcomes"
        role="group"
        aria-label="Past returns, lowest to highest. Choose a bar to try that move."
        onPointerLeave={() => setInspect(undefined)}
        onBlur={() => setInspect(undefined)}
      >
        {sorted.map((o, i) => (
          <button
            type="button"
            key={o.date}
            className={color(o.move)}
            data-lit={inspect === i}
            style={{ animationDelay: i * 14 + 'ms' }}
            onFocus={() => setInspect(i)}
            onPointerEnter={() => setInspect(i)}
            onClick={() => {
              setInspect(i)
              select(o.move)
            }}
            aria-label={'Use ' + pct(o.move, 2) + ' from ' + day(o.date, true)}
            tabIndex={i === (inspect ?? 0) ? 0 : -1}
            onKeyDown={(ev) => {
              const step = ev.key === 'ArrowLeft' ? -1 : ev.key === 'ArrowRight' ? 1 : 0
              if (!step) return
              ev.preventDefault()
              const next = (i + step + n) % n
              ;(ev.currentTarget.parentElement?.children[next] as HTMLButtonElement).focus()
            }}
          >
            <span style={{ height: 'max(2px, ' + (Math.abs(o.move) / max) * 48 + '%)' }} />
          </button>
        ))}
      </div>
      <div className="matchtip" aria-live="polite">
        {sample ? (
          <>
            {day(sample.date, true)} · {pct(sample.move, 2)} · {money(impact(row, sample.move), true)} on
            your stake
          </>
        ) : (
          <>Choose a bar to test that day’s move.</>
        )}
      </div>
    </div>
  )
}

function HistoryDetails({ e, row }: { e: Estimate; row: Holding }) {
  return (
    <details className="methodnotes">
      <summary>
        What did the model match?
        <ChevronDown />
      </summary>
      <p>
        Exposure found historical {row.name} headlines with overlapping topics. Each count shows how many
        sessions shared that topic. One session can match several.
      </p>
      <div className="signalcounts">
        {e.signals.map((item) => (
          <div key={item.name}>
            <span>{item.name}</span>
            <span>
              <i style={{ width: (100 * item.hits) / e.outcomes.length + '%' }} />
            </span>
            <strong>{item.hits}</strong>
          </div>
        ))}
      </div>
      <p>
        The model averages the next trading day’s return for each match. A few large gains can lift the
        average even if most days were down. The lower and upper values mark the middle 50% of those
        returns. Larger moves happened too.
      </p>
      <p>
        Training data span 2012–2020. In a 2019–20 test using only earlier training data, the model got
        direction right {validation.accuracy} of the time. Always picking “up” scored{' '}
        {validation.baseline}. The average absolute error was {validation.mae.toFixed(2)} percentage
        points.
      </p>
      <details>
        <summary>
          See all {e.outcomes.length} matches
          <ChevronDown />
        </summary>
        <table>
          <thead>
            <tr>
              <th>Session</th>
              <th>Shared topics</th>
              <th>Change</th>
            </tr>
          </thead>
          <tbody>
            {e.outcomes.map((o) => (
              <tr key={o.date}>
                <td>{day(o.date, true)}</td>
                <td>{o.match.join(', ')}</td>
                <td>{pct(o.move, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </details>
  )
}
export function Forecast({
  row,
  title,
  article,
  children,
}: {
  row: Holding
  title: string
  article?: Article
  children?: React.ReactNode
}) {
  const { estimate: e, count, tags } = useMemo(() => outlook(row.id, title), [row.id, title])
  const [custom, setCustom] = useState<number>()
  const scenario = useRef<HTMLDetailsElement>(null)
  const actual = article && observed(row.id, article.date)
  const move = custom ?? e?.mean ?? 0
  const boundaries = e ? [e.low, e.mean, e.high] : []
  const max = Math.max(20, Math.ceil(Math.max(...(e?.outcomes.map((o) => Math.abs(o.move)) ?? []))))
  const symbol = row.id.toUpperCase()
  return (
    <div className="outlook">
      <section className="forecastbox" aria-label="Headline estimate">
        <div className="outlookhead">
          <h3>
            <ChartNoAxesColumn />
            {actual ? day(actual.date) + ' estimate' : 'Next-session estimate'}
          </h3>
          <span>{e ? 'Low confidence' : 'No estimate'}</span>
        </div>
        {e ? (
          <>
            <div className="markpair">
              <div>
                <small>Estimated portfolio change</small>
                <strong className={color(e.mean)}>{money(impact(row, e.mean), true)}</strong>
              </div>
              <div>
                <small>{symbol} move</small>
                <strong>{pct(e.mean, 2)}</strong>
              </div>
            </div>
            <p className="readout">
              {symbol} averaged <b>{pct(e.mean, 2)}</b> the next trading day after {count} similar
              headlines. Your total {symbol} position is <b>{money(row.base)}</b>.
            </p>
            <div className="storyrange">
              <span>Middle 50% on your position</span>
              <b>
                {money(impact(row, e.low), true)} to {money(impact(row, e.high), true)}
              </b>
            </div>
          </>
        ) : (
          <p>
            {tags.length
              ? 'Only ' +
                count +
                ' similar trading days matched. The model needs at least ' +
                minSessions +
                '.'
              : 'The headline has no recognized event. Try a specific product, sales or regulatory development.'}
          </p>
        )}
        {actual && (
          <div className="actualmove">
            <External href={row.prices}>Recorded move · {day(actual.date)}</External>
            <strong className={color(actual.move.toNumber())}>{pct(actual.move, 2)}</strong>
          </div>
        )}
      </section>
      {children}
      {e && (
        <section className="matchpanel">
          <h3>How the model got {pct(e.mean, 2)}</h3>
          <p className="readout">
            The closest matches covered{' '}
            {e.signals
              .slice(0, 2)
              .map((sig) => sig.name + ' (' + sig.hits + ')')
              .join(' and ')}
            . Each bar shows the stock’s change on the next trading day. Other news and market conditions
            can also move the price.
          </p>
          <History
            estimate={e}
            row={row}
            select={(v) => {
              setCustom(v)
              if (scenario.current) scenario.current.open = true
            }}
          />
          <HistoryDetails e={e} row={row} />
        </section>
      )}
      <details className="manualmove" ref={scenario}>
        <summary>
          Test your own move
          <ChevronDown />
        </summary>
        <div className="experiment">
          {e && (
            <div className="rangechoices" role="group" aria-label="Choose a historical scenario">
              {['Lower', 'Model', 'Upper'].map((name, i) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={move === boundaries[i]}
                  onClick={() => setCustom(boundaries[i])}
                >
                  {name}
                  <strong>{pct(boundaries[i], 2)}</strong>
                </button>
              ))}
            </div>
          )}
          <div className="between testchange">
            <span>Your scenario</span>
            <b>{pct(move, 2)}</b>
          </div>
          <input
            type="range"
            aria-label="Hypothetical share price change"
            min={-max}
            max={max}
            step={0.01}
            value={move}
            aria-valuetext={pct(move, 2)}
            onChange={(ev) => setCustom(+ev.target.value)}
          />
          <div className="between sim" aria-live="polite">
            <span>
              {money(row.base)} × {pct(move, 2)}
            </span>
            <b>{money(impact(row, move), true)}</b>
          </div>
          <p>This scenario keeps other prices fixed. It leaves the headline estimate unchanged.</p>
        </div>
      </details>
    </div>
  )
}

export function HeadlineTest() {
  const { b } = useDesk()
  const [open, setOpen] = useState(false)
  const submitted = useRef<HTMLHeadingElement>(null)
  const [stock, setStock] = useState<Stock>('amzn')
  const [text, setText] = useState(storyFor(stock).title)
  const [run, setRun] = useState({ stock, title: text })
  const row = b.stocks.find((r) => r.id === run.stock)!
  const named = stockIds.filter((id) =>
    new RegExp('\\b(' + companies[id].name + '|' + id + ')\\b', 'i').test(text),
  )
  const mismatch = named.length > 0 && !named.includes(stock)
  return (
    <section className={'trynews ' + (open ? 'expanded' : '')}>
      <button className="trytoggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <ScanText />
        Try a headline{open ? <X /> : <ArrowUpRight />}
      </button>
      {open && (
        <div className="trybody">
          <form
            onSubmit={(ev) => {
              ev.preventDefault()
              if (text.trim() && !mismatch) {
                setRun({ stock, title: text.trim() })
                if (window.matchMedia('(max-width: 860px)').matches)
                  requestAnimationFrame(() => {
                    submitted.current?.focus({ preventScroll: true })
                    submitted.current?.scrollIntoView({ block: 'start' })
                  })
              }
            }}
          >
            <h2>What could move this stock?</h2>
            <p>
              Choose the company, then edit the headline or paste your own. Your text stays in this tab.
            </p>
            <label>
              Company
              <select
                value={stock}
                onChange={(ev) => {
                  const id = ev.target.value as Stock
                  setStock(id)
                  if (text === storyFor(stock).title) setText(storyFor(id).title)
                }}
              >
                {stockIds.map((id) => (
                  <option key={id} value={id}>
                    {companies[id].name} · {id.toUpperCase()}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Headline
              <textarea
                maxLength={320}
                required
                value={text}
                onChange={(ev) => setText(ev.target.value)}
                rows={3}
              />
            </label>
            {mismatch && (
              <p role="status">
                This headline mentions {named.map((id) => companies[id].name).join(', ')}. Choose the
                matching company or edit the headline.
              </p>
            )}
            <button type="submit" className="button primary" disabled={!text.trim() || mismatch}>
              Analyze headline <ArrowRight />
            </button>
            <p>
              The model matches topics in the headline. It can miss context, including a change in tone
              or a denial.
            </p>
          </form>
          <div>
            <h3 ref={submitted} tabIndex={-1} className="submitted" aria-live="polite">
              {run.stock.toUpperCase()} · {run.title}
            </h3>
            <Forecast key={run.stock + run.title} row={row} title={run.title} />
          </div>
        </div>
      )}
    </section>
  )
}
