'use client'
import { useState } from 'react'
import {
  ArrowRight,
  Calculator,
  Newspaper,
  RotateCcw,
  SlidersHorizontal,
  ChevronRight,
} from 'lucide-react'
import {
  type Entry,
  type Expense,
  type Holding,
  day,
  pct,
  amount,
  formula,
  funds,
  regions,
  phrase,
  rentScenario,
} from '@/lib/dashboard'
import { money, D } from '@/lib/engine'
import { EditButton, External, useDesk } from './workspace'
import { Picture } from './pictograms'
import { ForecastLine } from './outlook'
import { storyFor, type Article } from '@/lib/stories'
import { outlook } from '@/lib/outlook'
import { PriceLine } from './portfolio'
import { priceWindow } from '@/lib/dashboard'
import { expenseColor } from './charts'

function Basket({ row: r }: { row: Expense }) {
  const after = r.rate.plus(100).toNumber()
  const highlight = r.rate.lt(0) ? '#06937c' : '#ed8a2d'
  return (
    <figure className="diagram">
      <figcaption>What the same basket would cost</figcaption>
      <div className="basket">
        <svg viewBox="0 0 196 109" aria-hidden>
          {Array.from({ length: 140 }, (_, i) => {
            const x = (i % 14) * 14 + 1,
              y = Math.floor(i / 14) * 11
            const n =
              i % 14 >= 10
                ? 100 + ((i % 14) - 10) * 10 + Math.floor(i / 14)
                : (i % 14) + Math.floor(i / 14) * 10
            const common = Math.min(1, Math.max(0, Math.min(after, 100) - n))
            const changed = Math.min(1, Math.max(0, Math.max(after, 100) - n)) - common
            return (
              <g key={i}>
                <rect x={x} y={y} width="11" height="8" rx="1.8" fill="#e1e6f0" />
                {!!common && <rect x={x} y={y} width={11 * common} height="8" rx="1.6" fill="#6485f7" />}
                {!!changed && (
                  <rect
                    x={x + common * 11}
                    y={y}
                    width={11 * changed}
                    height="8"
                    rx="1.2"
                    fill={highlight}
                  />
                )}
              </g>
            )
          })}
        </svg>
        <div>
          <div className="oldnew">
            <span>
              <small>Aug 2025</small>
              <b>$100</b>
            </span>
            <ArrowRight />
            <span>
              <small>Aug 2026</small>
              <b>{money(new D(after))}</b>
            </span>
          </div>
          <p>
            Each block is $1.{' '}
            <strong style={{ color: r.rate.lt(0) ? '#007561' : '#a64b04' }}>
              {r.rate.lt(0) ? 'Green removes' : 'Orange adds'} {money(r.rate.abs())}.
            </strong>
          </p>
        </div>
      </div>
    </figure>
  )
}
function FundFlow({ row: r }: { row: Holding }) {
  return (
    <figure className="diagram">
      <figcaption>How the portfolio holds {r.name}</figcaption>
      <div className="flow">
        <div>
          {[
            ...r.paths.map((p) => ({ name: p.key.toUpperCase(), value: p.amount })),
            { name: 'Direct', value: r.direct },
          ].map((a, i) => (
            <div className="flowitem" key={a.name}>
              <i className={'token path' + i} />
              <span>{a.name}</span>
              <b>{money(a.value)}</b>
            </div>
          ))}
        </div>
        <svg aria-hidden preserveAspectRatio="none" viewBox="0 0 64 126" fill="none">
          {['M0 21C34 21 30 55 64 55', 'M0 63H64', 'M0 105C34 105 30 71 64 71'].map((path, i) => {
            const value = i === 2 ? r.direct : r.paths[i].amount
            return (
              <path
                key={path}
                d={path}
                stroke={['#4771ee', '#9569ee', '#16ad99'][i]}
                strokeOpacity={value.isZero() ? 0.28 : 0.95}
                strokeWidth={value.isZero() ? 1.2 : 2 + value.div(r.base).toNumber() * 6}
                strokeDasharray={value.isZero() ? '4 3' : undefined}
              />
            )
          })}
        </svg>
        <div className="companybox">
          <b>{r.id.toUpperCase()}</b>
          <strong>{money(r.base)}</strong>
          <small>{pct(r.share, 2, false)} of portfolio</small>
        </div>
      </div>
      <details className="weights">
        <summary>Fund weights &amp; rounding</summary>
        {r.paths.map((p) => (
          <p key={p.key}>
            <External href={funds[p.key].url}>{p.key.toUpperCase()}</External> {amount(p.balance)} ×{' '}
            {p.weight}% = {money(p.amount)}
          </p>
        ))}
        {!r.adjustment.isZero() && (
          <p>
            The combined amount is rounded once. The adjustment to the displayed rows is{' '}
            {money(r.adjustment, true)}.
          </p>
        )}
        <p>
          Vanguard N-PORT · Sep 30, 2026 holdings, filed Nov 27, 2026. The fund mix is held fixed for
          this calculation.
        </p>
      </details>
    </figure>
  )
}
function Experiment({ row: r, estimate }: { row: Entry; estimate?: number }) {
  const { b } = useDesk()
  const [manual, set] = useState<number | null>(null)
  const cost = r.kind === 'cost'
  const value = manual ?? (cost ? r.rate.toNumber() : (estimate ?? 0))
  const delta = r.base.mul(value).div(100)
  return (
    <section className="experiment">
      <div className="between">
        <h3>
          <SlidersHorizontal />
          {cost ? 'What if the index moved ' + pct(value, 1) + '?' : 'Test a different move'}
        </h3>
        <button className="textlink" disabled={manual === null} onClick={() => set(null)}>
          <RotateCcw />
          Reset
        </button>
      </div>
      <input
        type="range"
        aria-label={'Test a different ' + (cost ? 'index' : 'share price') + ' change'}
        aria-valuetext={pct(value, cost ? 1 : 2)}
        min={cost ? -10 : -30}
        max={cost ? 40 : 30}
        step={cost ? 0.1 : 0.01}
        value={value}
        onChange={(e) => set(+e.target.value)}
      />
      <div className="between limits">
        <span>{cost ? '−10%' : '−30%'}</span>
        <span>{cost ? '+40%' : '+30%'}</span>
      </div>
      <div className="presets">
        {(cost ? [-5, 0, 5, 10] : [-20, -10, 10, 20]).map((v) => (
          <button key={v} aria-pressed={manual === v} onClick={() => set(v)}>
            {pct(v, 0)}
          </button>
        ))}
      </div>
      <div className="between sim" aria-live="polite">
        <span>
          {cost
            ? manual === null
              ? 'At the reported rate'
              : 'At your test rate'
            : (manual !== null
                ? 'Your scenario'
                : estimate !== undefined
                  ? 'Model estimate'
                  : 'Starting value') +
              ' · ' +
              pct(value, 2)}
        </span>
        <b>
          {money(delta, true)} {cost ? 'per ' + b.period : 'in one day'}
        </b>
      </div>
      {manual !== null && cost && (
        <div className="trial">
          {[
            [r.delta, 'Index rate'],
            [delta, 'Test rate'],
          ].map(([value, label]) => {
            const d = value as InstanceType<typeof D>,
              scale = Math.max(r.delta.abs().toNumber(), delta.abs().toNumber(), 0.01)
            return (
              <div key={String(label)}>
                <span>{String(label)}</span>
                <span className="swing">
                  <i
                    style={{
                      width: (d.abs().toNumber() / scale) * 50 + '%',
                      ...(d.lt(0) ? { right: '50%', background: '#9270d9' } : { left: '50%' }),
                    }}
                  />
                </span>
                <b>{money(d, true)}</b>
              </div>
            )
          })}
        </div>
      )}
      <p>
        {cost
          ? 'Changing the test rate leaves your budget unchanged.'
          : 'Changing this slider only affects your scenario. The story estimate stays fixed.'}
      </p>
    </section>
  )
}

export function Detail({
  row: r,
  initialWeek = false,
  origin,
}: {
  row: Entry
  initialWeek?: boolean
  origin?: Article
}) {
  const [week, choose] = useState(initialWeek)
  const { b, select, back } = useDesk(),
    area = regions[b.metro]
  if (r.kind === 'stock') {
    const article = origin?.stock === r.id ? origin : storyFor(r.id)
    const forecast = outlook(r.id, article.title).estimate
    const { series, rate } = priceWindow(r.id, week)
    const start = week ? 'Dec 11' : 'Dec 17'
    const previous = r.base.mul(series[0]).div(r.after)
    const delta = r.base.minus(previous)
    return (
      <div className="sheetbody detail">
        <div className="detailhead">
          <Picture id={r.id} />
          <div>
            <h2>{r.name}</h2>
            <p>{r.id.toUpperCase()} · Dec 18, 2026</p>
          </div>
          <button className="textlink" onClick={() => select('edit')}>
            Edit numbers
          </button>
        </div>
        <section>
          <div className="valuation">{money(r.base)}</div>
          <p>
            {r.base.isZero() ? (
              'No measured position in this company.'
            ) : (
              <>
                This is <b>{pct(r.share, 2, false)}</b> of {amount(b.total)}.{' '}
                {r.direct.isZero() ? (
                  'All of it comes from shares inside the funds.'
                ) : (
                  <>
                    The account holds <b>{amount(r.direct)}</b> directly and{' '}
                    <b>{money(r.base.minus(r.direct))}</b> through funds.
                  </>
                )}
              </>
            )}{' '}
          </p>
        </section>
        <button
          className="related"
          onClick={article === origin && back ? back : () => select(`story-${article.id}`)}
        >
          <Newspaper />
          <span>
            <small>
              {article.publisher} · {day(article.date)}
            </small>
            <b>{article.title}</b>
            <ForecastLine compact row={r} article={article} />
          </span>
          <ChevronRight />
        </button>
        <FundFlow row={r} />
        <section className="closecalc">
          <div className="between">
            <div className="switcher" role="group" aria-label="Trading period">
              <button aria-pressed={!week} onClick={() => choose(false)}>
                1 day
              </button>
              <button aria-pressed={week} onClick={() => choose(true)}>
                1 week
              </button>
            </div>
            <External href={r.prices}>Closing prices</External>
          </div>
          <p>
            {start} to 18 · ${series[0].toFixed(2)} → ${r.after} ({pct(rate, 2)})
          </p>
          <div className="inlinechart">
            <PriceLine values={series} large point={series.length - 1} />
            <div className="between">
              <small>{start}</small>
              <small>Dec 18</small>
            </div>
          </div>
          <div className="equation">
            <div>
              <small>{start} stake</small>
              <b>{money(previous)}</b>
            </div>
            <span>×</span>
            <div>
              <small>Price change</small>
              <b>{pct(rate, 2, false)}</b>
            </div>
            <span>≈</span>
            <div>
              <small>Change</small>
              <b>{money(delta, true)}</b>
            </div>
          </div>
          <details className="weights">
            <summary>How the price change is calculated</summary>
            <p>
              Start with the Dec 18 amount of {money(r.base)}. Divide by ${r.after} and multiply by $
              {series[0].toFixed(2)} to estimate the previous value for the same shares. The difference
              is {money(delta, true)} using full precision. The article may have a different date. No
              cause is assumed.
            </p>
          </details>
        </section>
        <Experiment row={r} estimate={forecast?.mean} />
      </div>
    )
  }
  return (
    <div className="sheetbody detail">
      <div className="detailhead">
        <Picture id={r.id} />
        <div>
          <h2>{phrase(r)}</h2>
          <p>Bureau of Labor Statistics · {day(r.date, true)}</p>
        </div>
      </div>
      <section>
        <h3>
          <Newspaper />
          What happened
        </h3>
        <p>
          The <External href={area.url}>{area.area} price index</External> for {r.series.toLowerCase()}{' '}
          moved <b>{pct(r.rate)}</b> from Aug 2025 to Aug 2026. This is the area average. Your bill may
          differ.
        </p>
      </section>
      <section>
        <div className="between">
          <h3>
            <Calculator />
            The calculation
          </h3>
          <button className="textlink" onClick={() => select('edit')}>
            Edit numbers <ArrowRight />
          </button>
        </div>
        <div className="equation">
          <div>
            <small>Initial cost</small>
            <b>{amount(r.base)}</b>
          </div>
          <span>×</span>
          <div>
            <small>Local CPI</small>
            <b>{pct(r.rate, 1, false)}</b>
          </div>
          <span>=</span>
          <div>
            <small>Per {b.period}</small>
            <b>{money(r.delta, true)}</b>
          </div>
        </div>
        <p>
          {b.annual ? 'Twelve months at ' + amount(r.monthly) + ' per month. ' : ''}At that rate the same
          purchases would cost{' '}
          <b>
            {money(r.after)} per {b.period}
          </b>
          .
        </p>
      </section>
      <Basket row={r} />
      <Experiment row={r} />
    </div>
  )
}
export function Breakdown() {
  const { b, select } = useDesk()
  const [flat, toggle] = useState(false)
  const rent = b.costs.find((r) => r.id === 'rent')!
  const scenario = rentScenario(b, flat)
  const alt = rentScenario(b, true)
  const scale = Math.max(0.01, Math.abs(b.change.toNumber()), Math.abs(alt.change.toNumber()))
  return (
    <div className="sheetbody detail breakdown">
      <div className="between">
        <h2>{b.annual ? 'Yearly' : 'Monthly'} expenses</h2>
        <EditButton open={() => select('edit')} />
      </div>
      <p>
        San Francisco area prices, August 2025 to August 2026.{' '}
        {b.annual ? 'The yearly estimate applies the monthly difference for 12 months.' : ''}
      </p>
      <section className="rentlab">
        <h3>What if rent stayed flat?</h3>
        <div className="rents" role="group" aria-label="Choose a rent scenario">
          {[rentScenario(b, false), alt].map((v, i) => (
            <button aria-pressed={flat === !!i} key={i} onClick={() => toggle(!!i)}>
              <span>{i ? 'Rent held flat' : 'Local prices'}</span>
              <span className="rentbar">
                <i style={{ width: (v.change.abs().toNumber() / scale) * 100 + '%' }} />
              </span>
              <b>{money(v.change, true)}</b>
            </button>
          ))}
        </div>
        <p aria-live="polite">
          {rent.base.isZero()
            ? 'There is no rent in this budget.'
            : flat
              ? 'With rent fixed at ' +
                amount(rent.base) +
                ', the total falls by ' +
                money(b.change.minus(alt.change)) +
                ' compared with local prices.'
              : 'The local rent index rose ' +
                pct(rent.rate, 1, false) +
                ', adding ' +
                money(rent.delta) +
                ' per ' +
                b.period +
                '.'}{' '}
          The same purchases would cost{' '}
          <b>
            {money(scenario.revised)} per {b.period}
          </b>
          .
        </p>
      </section>
      <h3>{flat ? 'Budget with rent held flat' : 'Budget at local prices'}</h3>
      <div className="ledger">
        <div>
          <span>Expense</span>
          <span>Before × rate</span>
          <span>Change</span>
          <span>After</span>
        </div>
        {scenario.costs.map((r) => (
          <button key={r.id} onClick={() => select(r.id)} title="Show the published rate">
            <span>
              <i className="token" style={{ background: expenseColor[r.id] }} />
              {r.name}
            </span>
            <span>{formula(r)}</span>
            <span>{money(r.delta, true)}</span>
            <b>{money(r.after)}</b>
            <ChevronRight />
          </button>
        ))}
        <div>
          <b>Total</b>
          <b>{amount(b.spending)}</b>
          <b>{money(scenario.change, true)}</b>
          <b>{money(scenario.revised)}</b>
        </div>
      </div>
      <p>
        <External href={regions[b.metro].url}>BLS · {b.metro} area</External> · Aug 2025 to Aug 2026.{' '}
        {flat
          ? 'The rent scenario applies only to this view. Select any expense for its published rate.'
          : 'Totals use unrounded values.'}
      </p>
    </div>
  )
}
