'use client'
import { useState } from 'react'
import { Download, ChevronRight, ArrowUpDown, ArrowDown, ArrowUp, ArrowRight } from 'lucide-react'
import { day, exportCsv, phrase, formula, type Entry, type Topic } from '@/lib/dashboard'
import { money } from '@/lib/engine'
import { base, calendar } from '@/lib/site'
import { useDesk, type Select } from './workspace'
import { Picture } from './pictograms'
import { Budget } from './charts'
import { AccountChart, MarketTiles } from './market'
import { Daily, Feature } from './briefing'
const filters = [
  ['all', 'All'],
  ['cost', 'Living costs'],
  ['stock', 'Investments'],
] as const

export function Dashboard(published: { date: string; today: string }) {
  const { select } = useDesk()
  // A static page would otherwise show the day it was published.
  const { date, today } = base ? calendar() : published
  return (
    <>
      <div className="leadgrid">
        <Feature />
        <AccountChart />
      </div>
      <Daily today={today} date={date} />
      <div className="charts">
        <Budget select={select} />
        <MarketTiles />
      </div>
      <Reports select={select} />
    </>
  )
}
function Reports({ select }: { select: Select }) {
  const { b } = useDesk()
  const [filter, setFilter] = useState<'all' | 'stock' | 'cost'>('all')
  const [sort, setSort] = useState<'date' | 'impact' | ''>('')
  const [asc, direction] = useState(false)
  const [expanded, expand] = useState(false)
  const preview = filter === 'all' && !expanded
  function order(key: 'date' | 'impact') {
    direction(key === sort ? !asc : false)
    setSort(key)
  }
  const rows = b.rows.filter((r) => filter === 'all' || r.kind === filter)
  if (sort)
    rows.sort((r, s) => {
      if (sort === 'impact' && r.kind !== s.kind) return r.kind === 'cost' ? -1 : 1
      return (asc ? 1 : -1) * (sort === 'date' ? r.date.localeCompare(s.date) : r.delta.cmp(s.delta))
    })
  function sortIcon(key: 'impact' | 'date') {
    return sort !== key ? <ArrowUpDown /> : asc ? <ArrowUp /> : <ArrowDown />
  }
  const save = () => {
    const url = URL.createObjectURL(new Blob([exportCsv(b)], { type: 'text/csv;charset=utf-8;' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'Exposure-' + b.metro.replace(' ', '-') + '-' + b.period + '.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <section className="panel reports" aria-label="Reports and impact">
      <div className="toolbar">
        <h2>Impact by category</h2>
        <div className="filters">
          {filters.map(([key, name]) => (
            <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
              {name}{' '}
              <span>
                {key === 'all' ? b.rows.length : key === 'cost' ? b.costs.length : b.stocks.length}
              </span>
            </button>
          ))}
        </div>
        <button
          className="button small"
          onClick={save}
          title="Download all 14 calculations and their sources"
        >
          <Download />
          Export CSV
        </button>
      </div>
      <div className="reportgrid labels">
        <button onClick={() => order('date')} aria-label="Sort reports by date">
          What changed {sortIcon('date')}
        </button>
        <span>Before &amp; after</span>
        <span>Calculation</span>
        <button
          onClick={() => order('impact')}
          title="Sort within each time period"
          aria-label="Sort impact within each period"
        >
          Est. impact {sortIcon('impact')}
        </button>
      </div>
      <div className="mobileorder">
        <button onClick={() => order('date')}>Date {sortIcon('date')}</button>
        <button onClick={() => order('impact')}>Impact {sortIcon('impact')}</button>
      </div>
      {(preview ? rows.slice(0, 4) : rows).map((r) => (
        <Report key={r.id} r={r} select={select} />
      ))}
      {filter === 'all' && (
        <button className="morelines" onClick={() => expand((v) => !v)} aria-expanded={expanded}>
          {expanded ? 'Show fewer' : 'All ' + rows.length + ' calculations'} <ChevronRight />
        </button>
      )}
      <div className="footnote">
        {filter === 'cost'
          ? 'Estimates assume your purchases follow the local price index.'
          : filter === 'stock'
            ? 'Company estimates use the Dec 17–18 closing prices and September fund weights.'
            : 'Costs use a year of local price changes. Stock estimates cover Dec 17–18, 2026.'}{' '}
        Calculations use unrounded values.
      </div>
    </section>
  )
}
function Report({ r, select }: { r: Entry; select: (v: Topic) => void }) {
  const { b } = useDesk(),
    cost = r.kind === 'cost'
  const positive = cost ? r.delta.lt(0) : r.delta.gt(0)
  return (
    <button className="reportgrid report" onClick={() => select(r.id)}>
      <span className="storyname">
        <Picture id={r.id} />
        <span>
          <b>{phrase(r)}</b>
          <small>
            {cost
              ? 'Bureau of Labor Statistics · ' + day(r.date, true)
              : 'Closing prices · Dec 17–18, 2026'}
          </small>
        </span>
      </span>
      <span className="move">
        <b>
          {cost ? '$100' : '$' + r.close} <ArrowRight aria-label="to" />{' '}
          {cost ? money(r.rate.plus(100)) : '$' + r.after}
        </b>
        <small>{cost ? 'Same basket · 1 year' : r.id.toUpperCase() + ' · 1 day'}</small>
      </span>
      <span className="formula">
        {formula(r)}
        {!cost && <small className="mobileprice">Share price · 1 day</small>}
      </span>
      <span className="result">
        <b className={r.delta.isZero() ? '' : positive ? 'good' : cost ? '' : 'bad'}>
          {money(r.delta, true)}
        </b>
        <small>{cost ? 'per ' + b.period : 'one day'}</small>
      </span>
      <ChevronRight className="chev" />
    </button>
  )
}
