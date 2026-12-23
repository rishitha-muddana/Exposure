'use client'
import Link from 'next/link'
import Image from 'next/image'
import { useEffect, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  ChevronLeft,
  MapPin,
  Newspaper,
  SlidersHorizontal,
  RefreshCw,
  Fuel,
} from 'lucide-react'
import { useDesk, External } from './workspace'
import { type Board, day, pct, amount, regions } from '@/lib/dashboard'
import { type Article, type PressItem, articles, localStory, gasPrior } from '@/lib/stories'
import { money } from '@/lib/engine'
import { base, pressUrl } from '@/lib/site'
import { Forecast, ForecastLine, HeadlineTest } from './outlook'
import { Picture } from './pictograms'

function company(b: Board, s: PressItem) {
  return b.stocks.find((r) => r.id === s.stock)!
}
function pump(b: Board) {
  const spend = b.costs.find((c) => c.id === 'gas')!.monthly
  const gallons = spend.div('5.42')
  const change = gallons.mul('-0.10')
  return { spend, gallons, change }
}
function storyValue(b: Board, s: Article) {
  return s.stock
    ? s.stock.toUpperCase() + ' · ' + money(company(b, s).base) + ' exposed'
    : s.kind === 'gas'
      ? money(pump(b).change, true) + ' for the same gallons'
      : money(b.change, true) + ' per ' + b.period
}
function cover(s: Pick<Article, 'art' | 'stock'>, large = false) {
  return s.art ? (
    <Image
      src={base + '/art/' + s.art + '.webp'}
      width={1920}
      height={820}
      alt=""
      loading={large ? 'eager' : 'lazy'}
      className={'art ' + s.art}
    />
  ) : s.stock ? (
    <span className={'presssymbol ' + s.stock}>
      <Picture id={s.stock} />
    </span>
  ) : null
}
// The two rates are public. Which one matters more depends on the amounts entered.
function BudgetStory({ b }: { b: Board }) {
  const rent = b.costs.find((row) => row.id === 'rent')!
  const gas = b.costs.find((row) => row.id === 'gas')!
  const largest = b.costs.reduce((a, c) => (a.delta.abs().gte(c.delta.abs()) ? a : c))
  const compare =
    largest.id === 'rent' &&
    rent.rate.isPositive() &&
    gas.rate.gt(rent.rate) &&
    gas.delta.toDP(2).gt(0) &&
    rent.delta.toDP(2).gt(gas.delta.toDP(2))
  const rate = pct(largest.rate.abs(), 1, false)
  if (b.spending.isZero())
    return (
      <>
        <h1>What would the same purchases cost?</h1>
        <p>Enter your monthly expenses to see which local price changes matter most to you.</p>
      </>
    )
  if (compare)
    return (
      <>
        <h1>
          Gas prices rose faster.
          <br />
          Rent added more.
        </h1>
        <p>
          You budget more for rent, so a {pct(rent.rate, 1, false)} rise adds <b>{money(rent.delta)}</b>{' '}
          a {b.period}. Gas prices rose {pct(gas.rate, 1, false)}, adding <b>{money(gas.delta)}</b>.
        </p>
      </>
    )
  return (
    <>
      <h1>What would the same purchases cost?</h1>
      <p>
        At local prices, {amount(largest.base)} for {largest.name.toLowerCase()} would cost{' '}
        <b>{money(largest.after)}</b>. That’s {rate} {largest.rate.isNegative() ? 'less' : 'more'} for
        the same purchases.
      </p>
    </>
  )
}

export function Feature() {
  const { b, select, setAnnual } = useDesk()
  return (
    <section className="cityview budget" aria-label="San Francisco cost of living">
      <div className="cityart">{cover(localStory, true)}</div>
      <div className="cityhead">
        <span>
          <span className="cityname">
            <MapPin />
            San Francisco
          </span>
          <span className="costdates">Aug 2025 – Aug 2026</span>
        </span>
        <div className="switcher" aria-label="Budget period" role="group">
          {['Monthly', 'Yearly'].map((v, i) => (
            <button key={v} aria-pressed={b.annual === !!i} onClick={() => setAnnual(!!i)}>
              {v}
            </button>
          ))}
        </div>
      </div>
      <div className="citystats" aria-live="polite" aria-atomic="true">
        <BudgetStory b={b} />
        <div className="citychange">
          <span className="totalword">
            <span>Budget </span>total
          </span>
          <span className="reprice">
            {amount(b.spending)} <ArrowRight aria-label="becomes" /> {money(b.revised)}
          </span>
          <span className="storydelta">
            <b className="figure">{money(b.change, true)}</b>/{b.unit}
          </span>
        </div>
      </div>
      <div className="citylinks">
        <button className="morecost" onClick={() => select(b.spending.isZero() ? 'edit' : 'budget')}>
          {b.spending.isZero() ? 'Add expenses' : 'View breakdown'} <ArrowRight />
        </button>
        <button className="readlocal" onClick={() => select('story-sf')}>
          Read story
        </button>
      </div>
    </section>
  )
}
function fromFeed(item: PressItem): Article {
  return {
    ...item,
    body: '',
    context: item.stock
      ? ''
      : 'The story covers San Francisco. The budget below uses the published local price indexes for August 2025 to August 2026.',
  }
}
function NewsTile({
  article: s,
  full = false,
  fresh = false,
  range = false,
}: {
  article: Article
  full?: boolean
  fresh?: boolean
  range?: boolean
}) {
  const { select, b, readFeed } = useDesk()
  const r = s.stock ? company(b, s) : null
  const open = () => (fresh ? readFeed(s) : select(`story-${s.id}`))
  const tile = (
    <button className={'storytile articlecard ' + (full ? 'long' : '')} onClick={open}>
      <span className="thumb">{cover(fresh && !s.stock ? { ...s, art: 'sf' } : s)}</span>
      <span className="newsinfo">
        <small>
          {s.publisher} · {day(s.date, full)}
        </small>
        <b>{s.title}</b>
        {full && <span className="synopsis">{s.body}</span>}
        <span className="exposed">
          {fresh && !s.stock ? 'Local costs' : storyValue(b, s)} <ArrowUpRight />
        </span>
      </span>
      {r ? (
        <ForecastLine row={r} article={s} range={range} />
      ) : (
        <span className="signalline localrate">
          <span className="horizon">{s.kind === 'gas' ? 'Price per gallon' : 'San Francisco'}</span>
          <span className="shift">
            {s.kind === 'gas' ? (
              <>
                $5.42 <ArrowRight /> $5.32
              </>
            ) : (
              'View budget'
            )}{' '}
          </span>
        </span>
      )}
    </button>
  )
  return fresh ? <div className="fresh">{tile}</div> : tile
}
const leads = ['export', 'tv', 'glasses']
const featured = [
  ...leads.map((id) => articles.find((a) => a.id === id)!),
  ...articles.filter((a) => !leads.includes(a.id)),
]
export function Daily({ today, date }: { today: string; date: string }) {
  const { recent } = usePress()
  const fresh = recent?.filter((s) => s.date > articles[0].date).slice(0, 3) ?? []
  const deck = [...fresh.map(fromFeed), ...featured]
  const [start, move] = useState(0)
  const [range, toggle] = useState(false)
  const shown = Array.from({ length: 3 }, (_, i) => (start + i) % deck.length)
  return (
    <section className="dailylist">
      <div className="between">
        <div className="dayname">
          <h2>{deck[0].date === today ? 'Stories of the day' : 'Featured stories'}</h2>
          <span>{date}</span>
        </div>
        <div className="storynav">
          <div className="switcher" role="group" aria-label="Stock outlook">
            <button aria-pressed={!range} onClick={() => toggle(false)}>
              Estimate
            </button>
            <button aria-pressed={range} onClick={() => toggle(true)}>
              Range
            </button>
          </div>
          <button
            aria-label="Previous stories"
            onClick={() => move((i) => (i + deck.length - 3) % deck.length)}
          >
            <ChevronLeft />
          </button>
          <button aria-label="Next stories" onClick={() => move((i) => (i + 3) % deck.length)}>
            <ChevronRight />
          </button>
          <Link className="textlink" href="/stories">
            All stories <ArrowRight />
          </Link>
        </div>
      </div>
      <div className="compactnews" aria-live="polite">
        {shown.map((i) => (
          <NewsTile range={range} article={deck[i]} fresh={i < fresh.length} key={deck[i].url} />
        ))}
      </div>
    </section>
  )
}
export function ReadStory({ article: s }: { article: Article }) {
  const { b, select } = useDesk()
  const r = s.stock ? company(b, s) : null
  const area = regions[b.metro]
  const { change, spend, gallons } = pump(b)
  return (
    <article className="sheetbody detail article">
      {s.art && <div className="banner">{cover(s, true)}</div>}
      <div>
        <small>
          {s.publisher} · {day(s.date, true)}
        </small>
        <h2>{s.title}</h2>
      </div>
      {r ? (
        <>
          <Forecast row={r} title={s.title} article={s}>
            <section className="storytext">
              {s.body && <p>{s.body}</p>}
              {s.angle && (
                <p className="angle">
                  <b>Why it matters</b> {s.angle}
                </p>
              )}
              {s.id === 'export' && <p>{s.context}</p>}
              <div className="storysources">
                <External href={s.url}>Read the original article</External>
              </div>
            </section>
          </Forecast>
          <div className="quickmath">
            <div className="between">
              <b>{r.name}</b>
              <span>{b.total.gt(0) ? pct(r.share, 2, false) + ' of portfolio' : 'Dec 18'}</span>
            </div>
            <div className="valuation">{money(r.base)}</div>
            <div className="parts">
              <i
                className="own"
                style={{ width: (r.base.gt(0) ? r.direct.div(r.base).mul(100).toNumber() : 0) + '%' }}
              />
              <i
                className="via"
                style={{
                  width:
                    (r.base.gt(0) ? r.base.minus(r.direct).div(r.base).mul(100).toNumber() : 0) + '%',
                }}
              />
            </div>
            <p>
              {amount(r.direct)} directly + {money(r.base.minus(r.direct))} in funds
            </p>
            <button className="textlink" onClick={() => select(r.id)}>
              Trace the shares <ArrowRight />
            </button>
          </div>
        </>
      ) : (
        <>
          {s.body && <p>{s.body}</p>}
          <div className="storysources">
            <External href={s.url}>Read the original article</External>
            {s.kind === 'gas' && <External href={gasPrior}>Dec 11 price</External>}
          </div>
          <section>
            <h3>How it affects the budget</h3>
            <p>{s.context}</p>
          </section>
          {s.kind === 'gas' ? (
            <>
              <div className="quickmath">
                <div className="between">
                  <b>Same gallons</b>
                  <span>Dec 11–18, 2026</span>
                </div>
                <div className="valuation">{money(change, true)}</div>
                <p>
                  A budget of {amount(spend)} bought {gallons.toFixed(2)} gallons at $5.42 each. At $5.32
                  the same fuel costs {money(spend.plus(change))}.
                </p>
                <div className="between">
                  <span>{gallons.toFixed(2)} gal × −$0.10</span>
                  <b>≈ {money(change, true)}</b>
                </div>
              </div>
              <button className="textlink" onClick={() => select('gas')}>
                <Fuel />
                Compare with the annual gasoline index <ArrowRight />
              </button>
            </>
          ) : (
            <>
              <div className="quickmath">
                <div className="between">
                  <b>{b.metro} area</b>
                  <span>Aug 2025–26</span>
                </div>
                <div className="valuation">
                  {money(b.change, true)} <small>per {b.period}</small>
                </div>
                <p>
                  {amount(b.spending)} at the start becomes {amount(b.revised)}. Select an expense to see
                  the calculation.
                </p>
                {b.costs.map((c) => (
                  <button key={c.id} className="costline" onClick={() => select(c.id)}>
                    <Picture id={c.id} />
                    <b>{c.name}</b>
                    <span>
                      {amount(c.base)} × {pct(c.rate, 1, false)}
                    </span>
                    <strong>{money(c.delta, true)}</strong>
                    <ChevronRight />
                  </button>
                ))}
              </div>
              <div className="between">
                <External href={area.url}>Local price data</External>
                <button className="textlink" onClick={() => select('budget')}>
                  View breakdown <ArrowRight />
                </button>
              </div>
            </>
          )}
        </>
      )}
      <button className="button" onClick={() => select('edit')}>
        <SlidersHorizontal />
        Edit numbers
      </button>
    </article>
  )
}

type News = { items: PressItem[]; available: number; total?: number; checkedAt: string }
function usePress() {
  const [news, show] = useState<News | null>(null),
    [retry, trigger] = useState(0),
    [failed, error] = useState(false)
  useEffect(() => {
    const abort = new AbortController()
    const pull = async () => {
      try {
        const reply = await fetch(pressUrl, { signal: abort.signal })
        if (!reply.ok) throw Error()
        const data: News = await reply.json()
        if (!abort.signal.aborted) {
          show(data)
          error(!data.available)
        }
      } catch {
        if (!abort.signal.aborted) error(true)
      }
    }
    void pull()
    const clock = window.setInterval(() => {
      if (document.visibilityState === 'visible') void pull()
    }, 900000)
    return () => {
      abort.abort()
      window.clearInterval(clock)
    }
  }, [retry])
  const recent = news?.items.filter(
    (s) => !articles.some((a) => a.url.split('?')[0] === s.url.split('?')[0]),
  )
  return { news, recent, trigger, failed }
}
function Wire({ filter }: { filter: string }) {
  const { readFeed, b } = useDesk()
  const { news, recent, trigger, failed } = usePress()
  const visible = recent?.filter(
    (s) => filter === 'All' || (filter === 'Companies' ? s.stock : !s.stock),
  )
  return (
    <section className="panel wire">
      <div className="between">
        <h2>
          <Newspaper />
          More from publishers
        </h2>
        <button className="square" aria-label="Check feeds" onClick={() => trigger((v) => v + 1)}>
          <RefreshCw />
        </button>
      </div>
      <p>
        {failed
          ? 'Publisher feeds are unavailable. The dated articles above are still available.'
          : news
            ? 'Checked ' +
              new Date(news.checkedAt).toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
                timeZone: 'America/Los_Angeles',
              }) +
              ' PT · ' +
              news.available +
              (news.total ? ' of ' + news.total : '') +
              ' feeds available'
            : 'Checking publisher feeds…'}
      </p>
      {visible?.map((s) => (
        <div className="wireitem" key={s.id}>
          <div>
            <small>
              {s.publisher} · {day(s.date, true)}
            </small>
            <External href={s.url}>{s.title}</External>
          </div>
          <button onClick={() => readFeed(fromFeed(s))}>
            {s.stock ? <ForecastLine compact row={company(b, s)} article={s} /> : 'Local budget'}
            <ChevronRight />
          </button>
        </div>
      ))}
      {visible?.length === 0 && !failed && <p>No additional articles in the past 30 days.</p>}
    </section>
  )
}
export function StoriesPage() {
  const [filter, set] = useState('All')
  const filtered = articles.filter(
    (s) => filter === 'All' || (filter === 'Companies' ? s.stock : !s.stock),
  )
  return (
    <>
      <div className="heading">
        <div>
          <h1>Stories</h1>
        </div>

        <div className="filters">
          {['All', 'Companies', 'Local costs'].map((f) => (
            <button key={f} aria-pressed={f === filter} onClick={() => set(f)}>
              {f}
            </button>
          ))}
        </div>
      </div>
      {filter !== 'Local costs' && <HeadlineTest />}
      <div className="allnews">
        {filtered.map((s) => (
          <NewsTile key={s.id} article={s} full />
        ))}
      </div>
      <Wire filter={filter} />
    </>
  )
}
