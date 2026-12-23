'use client'
import Link from 'next/link'
import Image from 'next/image'
import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Calculator,
  ChartNoAxesCombined,
  ChevronRight,
  FileSpreadsheet,
  Landmark,
  MapPin,
  Pencil,
  RefreshCw,
  Wallet,
  Workflow,
} from 'lucide-react'
import { amount, day, funds, pct } from '@/lib/dashboard'
import { localStory, storyFor } from '@/lib/stories'
import { money, sum } from '@/lib/engine'
import { impact, outlook, validation } from '@/lib/outlook'
import { replay } from '@/lib/replay'
import { base } from '@/lib/site'
import report from '@/data/benchmark.json'
import { External, useDesk } from '@/components/workspace'
import './method.css'

function StoryFlow() {
  const { b, select } = useDesk()
  const [local, switchTopic] = useState(false)
  const stock = b.stocks.find((r) => r.id === 'nvda')!
  const companyStory = storyFor(stock.id)
  const prediction = outlook(stock.id, companyStory.title).estimate
  const article = local ? localStory : companyStory
  const outcome = local ? money(b.change, true) : money(stock.base)
  const size = local ? b.increase : b.total.gt(0) ? stock.share : null
  return (
    <section className="panel walkthrough" aria-labelledby="flow-title">
      <div className="flowhead">
        <h2 id="flow-title">From headline to estimate</h2>
        <div className="switcher" role="group" aria-label="Choose a story to trace">
          <button aria-pressed={!local} onClick={() => switchTopic(false)}>
            <ChartNoAxesCombined />
            Company news
          </button>
          <button aria-pressed={local} onClick={() => switchTopic(true)}>
            <MapPin />
            Local prices
          </button>
        </div>
      </div>
      <figure className="storyflow">
        <div className="flowinput">
          <button onClick={() => select(`story-${article.id}`)}>
            <span className="flowthumb" aria-hidden="true">
              {[companyStory, localStory].map((item) => (
                <Image
                  key={item.id}
                  alt=""
                  src={base + '/art/' + item.art + '.webp'}
                  data-active={item.id === article.id}
                  width={256}
                  height={110}
                  loading="eager"
                />
              ))}
            </span>
            <span>
              <small>
                {article.publisher} · {day(article.date, true)}
              </small>
              <b>{article.title}</b>
            </span>
            <ArrowUpRight />
          </button>
          <button onClick={() => select('edit')}>
            <span className="flowicon">
              <Wallet />
            </span>
            <span>
              <small>
                {local ? 'Your ' + (b.annual ? 'yearly' : 'monthly') + ' budget' : 'Your portfolio'}
              </small>
              <b>{local ? amount(b.spending) + ' in expenses' : amount(b.total) + ' invested'}</b>
            </span>
            <Pencil />
          </button>
          <Link href="/sources">
            <span className="flowicon">{local ? <FileSpreadsheet /> : <Landmark />}</span>
            <span>
              <small>{local ? 'BLS · Aug 2025 to Aug 2026' : 'SEC filings · Sep 30, 2026'}</small>
              <b>{local ? 'San Francisco price changes' : 'VOO and VUG fund weights'}</b>
            </span>
            <ChevronRight />
          </Link>
        </div>
        <svg className="merge" viewBox="0 0 60 300" preserveAspectRatio="none" fill="none" aria-hidden>
          <path d="M0 50 H5 Q28 50 28 73 V127 Q28 150 51 150 M0 250 H5 Q28 250 28 227 V173 Q28 150 51 150 M0 150 H60" />
        </svg>
        <div className="flowcalc" key={article.id}>
          <h3>{local ? 'Reprice each expense' : 'Match NVIDIA (NVDA)'}</h3>
          <span>
            {local
              ? 'Multiply each expense by its local price change, then add the differences.'
              : 'Multiply each fund balance by its NVIDIA weight, then add direct shares.'}
          </span>
          <dl>
            {local ? (
              b.costs.map((c) => (
                <div key={c.id}>
                  <dt>{c.name}</dt>
                  <dd>{money(c.delta, true)}</dd>
                </div>
              ))
            ) : (
              <>
                {stock.paths.map((path) => (
                  <div key={path.key}>
                    <dt>Via {path.key.toUpperCase()}</dt>
                    <dd>{money(path.amount)}</dd>
                  </div>
                ))}
                <div>
                  <dt>Direct shares</dt>
                  <dd>{money(stock.direct)}</dd>
                </div>
              </>
            )}
          </dl>
        </div>
        <span className="finish" aria-hidden />
        <button
          key={article.id + '-result'}
          className="flowresult"
          onClick={() => select(local ? 'budget' : `story-${companyStory.id}`)}
        >
          {!local && prediction ? (
            <>
              <span>NVDA · Next-session estimate</span>
              <strong data-long={money(impact(stock, prediction.mean), true).length > 12}>
                {money(impact(stock, prediction.mean), true)}
              </strong>
              <span>
                {pct(prediction.mean, 2)} on {money(stock.base)} in NVIDIA
              </span>
              <span className="flowconfidence">
                {size ? pct(size, 2, false) + ' of portfolio · ' : ''}Low confidence
              </span>
            </>
          ) : (
            <>
              <span>{local ? (b.annual ? 'Yearly' : 'Monthly') + ' change' : 'NVIDIA exposure'}</span>
              <strong data-long={outcome.length > 12}>{outcome}</strong>
              <span>
                {size === null
                  ? local
                    ? 'No expenses entered'
                    : 'No holdings entered'
                  : local
                    ? pct(size, 2) + ' for the same purchases'
                    : pct(size, 2, false) + ' of your portfolio'}
              </span>
            </>
          )}
          <span className="flowaction">
            {local ? 'See the math' : 'Open story & estimate'} <ArrowRight />
          </span>
        </button>
        <figcaption aria-live="polite">
          {local ? (
            <>
              Mission Local asked residents what they could still afford. To compare the same purchases a
              year apart, Exposure applies six local price changes to your budget. At August 2026 prices,{' '}
              {amount(b.spending)} becomes{' '}
              <b>
                {money(b.revised)} per {b.period}
              </b>
              .
            </>
          ) : (
            <>
              The vote came after the Dec 18 close. To estimate the next session, the model averages the
              returns that followed similar NVIDIA headlines. The price change may have other causes.
              {prediction && (
                <button className="modelpath" onClick={() => select(`story-${companyStory.id}`)}>
                  <span>{prediction.outcomes.length} similar headlines</span>
                  <ArrowRight />
                  <span>{pct(prediction.mean, 2)} average move</span>
                  <ArrowRight />
                  <strong>{money(impact(stock, prediction.mean), true)} on this stake</strong>
                  <ArrowUpRight />
                </button>
              )}
            </>
          )}
        </figcaption>
      </figure>
    </section>
  )
}

function DataPath() {
  return (
    <section className="panel resource mechanics">
      <h2>
        <span className="tile">
          <Workflow />
        </span>
        How the data moves
      </h2>
      <dl>
        <div>
          <dt>How are stories matched?</dt>
          <dd>
            Everyone gets the same headlines. The ten annotated stories have preset tags. For new
            articles, the server maps eight company feeds to stock tickers and checks Mission Local
            headlines for words like “rent” or “groceries.” Your browser matches the tag to your holdings
            or expenses.
          </dd>
        </div>
        <div>
          <dt>Does AI estimate the impact?</dt>
          <dd>
            A machine learning model estimates the stock move. It reads the headline and the ticker. Your
            browser multiplies that percentage by your direct and fund holdings. Local budgets still use
            published price indexes.
          </dd>
        </div>
        <div>
          <dt>How does a headline become a percentage?</dt>
          <dd>
            The model tags topics like streaming and product launches. It uses weighted cosine similarity
            to find up to 30 comparable headlines for the same company, one per trading session. It
            averages the next session’s close-to-close returns. This is called k-nearest neighbors
            regression. Fewer than 12 matches means no estimate.
          </dd>
        </div>
        <div>
          <dt>How reliable is it?</dt>
          <dd>
            The model trained on 2012–18 headlines made {validation.n} estimates across{' '}
            {validation.tested.toLocaleString('en-US')} later company sessions through April 2020. It got
            the direction right {validation.accuracy} of the time. Always guessing “up” scored{' '}
            {validation.baseline}. Average error was {validation.mae.toFixed(2)} percentage points. The
            current model includes the later data too. It can miss tone, contrary evidence or new
            business lines. Market moves can have many causes. Use the range to test the size of a gain
            or loss.
          </dd>
        </div>
        <div>
          <dt>What updates automatically?</dt>
          <dd>
            {base ? (
              'On this hosted copy, publisher headlines are saved each time the site is published. '
            ) : (
              <>
                While Dashboard or Stories is visible, it checks <code>/api/stories</code> every 15
                minutes for updates from nine RSS feeds.{' '}
              </>
            )}
            Fund weights, closing prices and local price indexes come from a dated snapshot. A new
            headline leaves those numbers unchanged.
          </dd>
        </div>
        <div>
          <dt>Where do my edits go?</dt>
          <dd>
            Your browser recalculates the amounts when you edit them. They stay in this tab until you
            reload. A CSV export includes your calculated amounts.
          </dd>
        </div>
      </dl>
      <Link className="textlink" href="/sources">
        Inspect the data sources <ArrowRight />
      </Link>
    </section>
  )
}

function Accuracy() {
  const { b, select } = useDesk()
  const meta = b.stocks.find((r) => r.id === 'meta')!
  const rounded = sum(meta.paths.map((p) => p.amount.toDP(2))).plus(meta.direct)
  return (
    <section className="panel resource">
      <h2>
        <span className="tile">
          <Calculator />
        </span>
        Why the last cent can differ
      </h2>
      <p>
        Here’s how Meta fits inside your {amount(b.total)} portfolio. The two fund amounts are already
        part of the fund balances. Counting them again would inflate the portfolio total.
      </p>
      <div className="proof">
        {meta.paths.map((p) => (
          <div key={p.key}>
            <External href={funds[p.key].url}>{p.key.toUpperCase()}</External>
            <span>
              {money(p.balance, false, true)} × {p.weight}%
            </span>
            <b>{money(p.amount)}</b>
          </div>
        ))}
        <div>
          <b>Direct</b>
          <span>Individual shares</span>
          <b>{money(meta.direct)}</b>
        </div>
        <div>
          <span>Sum of displayed rows</span>
          <b>{money(rounded)}</b>
        </div>
        <div>
          <span>Rounded once</span>
          <b>{money(meta.base)}</b>
        </div>
      </div>

      <p>
        The calculator keeps 60 significant digits and rounds the combined amount once.{' '}
        {meta.adjustment.isZero()
          ? 'Both totals agree for these balances.'
          : 'Rounding each row first changes the result by ' + money(meta.adjustment.abs()) + '.'}
      </p>
      <button className="textlink" onClick={() => select('meta')}>
        Trace Meta through your holdings <ArrowRight />
      </button>
    </section>
  )
}

function Corrections() {
  const [step, set] = useState(0)
  const result = replay(step === 2 ? '4.10' : '4.00')
  return (
    <section className="panel resource">
      <h2>
        <span className="tile">
          <RefreshCw />
        </span>
        What if a fund revises its filing?
      </h2>
      <p>
        The optional publication service checks the fund, instrument, reporting period and units. It
        keeps earlier records intact. Try sending a correction twice to this isolated example.
      </p>
      <div className="replay">
        <small>Test holding · $10,000</small>
        <h3 aria-live="polite">
          {step === 0 ? '4.00% → ' + money(result.before) : '4.10% → ' + money(result.after)}
        </h3>
        <p>
          {step === 0
            ? 'Original filing.'
            : step === 1
              ? 'The revised weight changes one result.'
              : 'Repeated revision. ' + result.changed + ' financial rows changed.'}{' '}
          A separate holding stays at {money(result.unrelated)}.
        </p>
        <div className="actions">
          <button className="button" onClick={() => set(0)}>
            Reset
          </button>
          <button className="button primary" onClick={() => set(1)}>
            Apply correction
          </button>
          <button className="button" disabled={!step} onClick={() => set(2)}>
            Replay correction
          </button>
        </div>
      </div>
      <details>
        <summary>Measured replay performance · 100,000 test positions</summary>
        <p>
          Median processing time for a selective update and a full rebuild. One revision affected{' '}
          {report.single.affected.toLocaleString('en-US')} of 10,000 test households. Every selective
          result matched a full rebuild.
        </p>
        {(['single', 'duplicate', 'broad'] as const).map((k, i) => (
          <p key={k} className="between">
            <b>{['One revision', 'Repeated revision', 'All weights'][i]}</b>
            <span>
              {report[k].selective.median.toFixed(2)} ms vs {report[k].full.median.toFixed(2)} ms
            </span>
          </p>
        ))}
        <small>
          {report.method} {report.environment.join(' · ')} · {report.date.slice(0, 10)}
        </small>
      </details>
    </section>
  )
}

export default function Method() {
  return (
    <div className="subpage method">
      <h1>How it works</h1>
      <p className="intro">
        See which investments a headline touches and what local price changes mean for your budget.
      </p>
      <StoryFlow />
      <DataPath />
      <section className="panel resource mechanics">
        <h2>
          <span className="tile">
            <ChartNoAxesCombined />
          </span>
          How to read the charts
        </h2>
        <dl>
          <div>
            <dt>Portfolio value</dt>
            <dd>
              For each stock or fund, divide the Dec 18, 2026 balance by its closing price to estimate
              shares. Multiply by each earlier close to reconstruct the week. Other holdings stay flat.
              The comparison with VOO starts at the Dec 11 close and excludes dividends, fees and
              deposits.
            </dd>
          </div>
          <div>
            <dt>Stock exposure</dt>
            <dd>
              The Sep 30 fund filings give each company’s percentage of each fund. Those weights can
              change. The 1D and 1W views show actual price changes over different periods. A story’s
              slider tests a price move you choose, with everything else held fixed.
            </dd>
          </div>
          <div>
            <dt>Cost of living</dt>
            <dd>
              The August 2025 to August 2026 indexes measure prices for the San Francisco area. Each
              expense gets its own rate. Your rent may have stayed flat, so the breakdown lets you set
              its rise to zero. Yearly totals multiply the monthly difference by twelve.
            </dd>
          </div>
        </dl>
      </section>
      <Accuracy />
      <Corrections />
    </div>
  )
}
