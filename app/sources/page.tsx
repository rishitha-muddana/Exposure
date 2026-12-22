'use client'
import Link from 'next/link'
import { ArrowRight, Building2, ChartCandlestick, MapPin } from 'lucide-react'
import { storyFor, articles, gasPrior } from '@/lib/stories'
import { quoteUrl, day, fundIds, funds, pct, regions } from '@/lib/dashboard'
import { validation } from '@/lib/outlook'
import { Picture } from '@/components/pictograms'
import { External, useDesk } from '@/components/workspace'

export default function Sources() {
  const { b } = useDesk()
  const local = regions[b.metro]
  return (
    <div className="subpage">
      <h1>Sources</h1>
      <section className="panel resource">
        <div className="between">
          <h2>
            <span className="tile">
              <MapPin />
            </span>
            Local prices
          </h2>
        </div>
        <p>
          <External href={local.url}>{local.area} · Bureau of Labor Statistics</External>
        </p>
        <p>Table 1, CPI-U · Aug 2025 to Aug 2026 · Unadjusted · Released Sep 11, 2026</p>
        <p>
          <External href="https://www.bls.gov/regions/west/news-release/2026/consumerpriceindex_sanfrancisco_20261110.htm">
            Why August?
          </External>{' '}
          October 2025 observations were missing, so BLS could not publish a comparable annual October
          change for most series.
        </p>

        <p>
          {articles
            .filter((a) => !a.stock)
            .map((a) => (
              <span key={a.id}>
                <External href={a.url}>
                  {a.publisher} · {day(a.date)}
                </External>{' '}
                ·{' '}
              </span>
            ))}
          <External href={gasPrior}>Dec 11 gas prices</External>
        </p>
        <div className="localseries">
          {b.costs.map((r) => (
            <Link key={r.id} href={'/?report=' + r.id}>
              <Picture id={r.id} />
              <span>
                <b>{r.name}</b>
                <small>{r.series}</small>
              </span>
              <strong>{pct(r.rate)}</strong>
              <ArrowRight />
            </Link>
          ))}
        </div>
      </section>
      <section className="panel resource">
        <h2>
          <span className="tile purple">
            <ChartCandlestick />
          </span>
          Company news and closing prices
        </h2>
        <p>
          Price changes compare the Dec 17 and Dec 18 regular closes. Publication dates are shown
          separately. The chart also uses the earlier closes back to Dec 11.{' '}
          <External href={quoteUrl('voo')}>VOO prices</External> ·{' '}
          <External href={quoteUrl('vug')}>VUG prices</External>
        </p>
        {b.stocks.map((r) => (
          <div key={r.id} className="sourcerow">
            <Link href={'/?report=' + r.id}>
              <Picture id={r.id} />
              <b>
                {r.name}
                <small>{r.id.toUpperCase()}</small>
              </b>
            </Link>
            <div>
              <External href={storyFor(r.id).url}>{storyFor(r.id).title}</External>
              <small>
                {storyFor(r.id).publisher} · {day(storyFor(r.id).date, true)}
              </small>
            </div>
            <div>
              <External href={r.prices}>
                ${r.close} → ${r.after} · {pct(r.rate, 2)}
              </External>
              <small>
                {day(r.date)} to {day(r.next, true)} ·{' '}
                {r.prices.includes('yahoo') ? 'Yahoo Finance' : 'Quantellect'}
              </small>
            </div>
          </div>
        ))}
      </section>
      <section className="panel resource" id="model">
        <h2>
          <span className="tile">
            <ChartCandlestick />
          </span>
          Headline model
        </h2>
        <p>
          <External href="https://www.kaggle.com/datasets/miguelaenlle/massive-stock-news-analysis-db-for-nlpbacktests">
            Historical headlines · Miguel Aenlle
          </External>
          {' · '}
          <External href="https://www.kaggle.com/datasets/jacksoncrow/stock-market-dataset">
            Adjusted closes · Jackson Crow
          </External>
        </p>
        <p>
          {validation.sessions.toLocaleString('en-US')} company trading sessions from January 2012
          through April 1, 2020. Meta uses Facebook’s trading history. The model compares topics within a
          company and measures returns on the first trading day after publication. Headline timestamps
          vary in precision, so the model skips same-day returns.
        </p>
        <p>
          In a 2019–20 test, direction accuracy was {validation.accuracy} versus {validation.baseline}{' '}
          for always guessing an increase. Mean absolute error was {validation.mae.toFixed(2)} percentage
          points versus {validation.flatMae.toFixed(2)} for predicting no change. The range on each card
          covers the middle half of matched outcomes. It does not set a limit on gains or losses.
        </p>
        <Link className="textlink" href="/method">
          See how the model works <ArrowRight />
        </Link>
      </section>
      <section className="panel resource">
        <h2>
          <span className="tile">
            <Building2 />
          </span>
          Fund holdings
        </h2>
        <p>
          Vanguard’s SEC Form N-PORT · Part C.2 · Percent of net assets as of Sep 30, 2026 · Filed Nov
          27, 2026
        </p>
        <div className="sourcesplit">
          {fundIds.map((k) => (
            <div key={k}>
              <External href={funds[k].url}>
                {k.toUpperCase()} · {funds[k].title}
              </External>
              <small>{funds[k].accession}</small>
              {b.stocks.map((r) => (
                <div className="between" key={r.id}>
                  <span>
                    {r.name}
                    <small>{r.isin}</small>
                  </span>
                  <b>{r[k]}%</b>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
