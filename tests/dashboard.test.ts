import test from 'node:test'
import assert from 'node:assert/strict'
import {
  calculate,
  example,
  blank,
  companies,
  regions,
  funds,
  stockIds,
  topics,
  benchmark,
  rentScenario,
  priceWindow,
  exportCsv,
  pct,
} from '../lib/dashboard'
import { D, sum } from '../lib/engine'

import { articles, storyFor, pressDay } from '../lib/stories'
import { feeds, parsePress } from '../lib/server/press'
import { quotes, sessions, quoteUrl } from '../lib/dashboard'

const board = calculate(example)
test('all 14 measures have dated sources, all 10 stories are linked', () => {
  assert.equal(new Set(topics).size, 14)
  assert.equal(articles.length, 10)
  assert.equal(new Set(articles.map((a) => a.url)).size, 10)
  assert.equal(articles.filter((s) => s.stock).length, 8)
  assert.ok(
    articles.every(
      (a) =>
        a.url.startsWith('https://') &&
        a.body &&
        a.context &&
        a.date >= '2026-12-09' &&
        a.date <= '2026-12-20',
    ),
  )
  for (const area of Object.values(regions)) {
    assert.equal(new URL(area.url).hostname, 'www.bls.gov')
    assert.equal(Object.keys(area.rate).length, 6)
    assert.ok(area.url.endsWith('_20260911.htm'))
  }
  for (const id of stockIds) {
    assert.match(companies[id].isin, /^US[0-9A-Z]{10}$/)
    assert.equal(storyFor(id).stock, id)
  }
  for (const f of ['voo', 'vug'] as const) {
    assert.equal(funds[f].period, '2026-09-30')
    assert.equal(funds[f].published, '2026-11-27')
    assert.equal(new URL(funds[f].url).hostname, 'www.sec.gov')
    assert.ok(sum(stockIds.map((k) => new D(companies[k][f]))).lt(100))
  }
  for (const id of Object.keys(quotes) as (keyof typeof quotes)[]) {
    assert.equal(quotes[id].length, sessions.length)
    assert.ok(quotes[id].every((q) => +q > 0))
    assert.equal(new URL(quoteUrl(id)).hostname, 'finance.yahoo.com')
  }
})
test('San Francisco costs use the local index and include falling medical costs', () => {
  assert.equal(board.spending.toString(), '4300')
  assert.equal(board.revised.toString(), '4441.46')
  assert.equal(pct(board.increase!, 2), '+3.29%')
  assert.deepEqual(
    board.costs.map((c) => c.delta.toFixed(2)),
    ['72.80', '13.94', '-0.96', '13.20', '2.52', '39.96'],
  )
  assert.deepEqual(Object.keys(regions), ['San Francisco'])
  assert.equal(board.change.toFixed(2), '141.46')
})
test('rent held flat removes only rent and leaves the original basket unchanged', () => {
  const alt = rentScenario(board, true)
  assert.equal(alt.change.toFixed(2), '68.66')
  assert.equal(alt.revised.toFixed(2), '4368.66')
  assert.equal(alt.costs[0].rate.toFixed(), '0')
  assert.equal(board.costs[0].rate.toFixed(), '2.6')
  assert.deepEqual(alt.costs.slice(1), board.costs.slice(1))
  assert.equal(rentScenario(calculate(example, true), true).change.toFixed(2), '823.92')
  assert.equal(rentScenario(calculate({ ...blank, health: '100' }), true).change.toFixed(2), '-0.40')
})
test('the chart indexes VOO and the account to the same close, with two distinct price windows', () => {
  const { fund, portfolio } = benchmark(board)
  assert.deepEqual(
    portfolio.map((p) => p?.toFixed(2)),
    ['0.00', '-1.31', '-2.58', '-1.48', '2.55', '4.55'],
  )
  assert.deepEqual(
    fund.map((p) => p.toFixed(2)),
    ['0.00', '-1.14', '-2.38', '-1.33', '1.93', '3.43'],
  )
  assert.ok(benchmark(calculate(blank)).portfolio.every((t) => t === null))
  assert.equal(priceWindow('nvda', true).rate.toFixed(2), '10.73')
  assert.equal(priceWindow('aapl', true).rate.toFixed(2), '-0.26')
  for (const stock of board.stocks) {
    assert.equal(priceWindow(stock.id, false).rate.toFixed(12), stock.rate.toFixed(12))
    assert.equal(priceWindow(stock.id, false).series.length, 2)
    assert.equal(priceWindow(stock.id, true).series.length, 6)
  }
})
test('annualization happens before rounding and keeps holdings unchanged', () => {
  const year = calculate(example, true)
  assert.equal(year.change.toString(), '1697.52')
  assert.deepEqual(year.stocks, board.stocks)
  assert.equal(calculate({ ...blank, groceries: '0.25' }, true).change.toFixed(2), '0.07')
})
test('2 funds and 6 direct stocks are the only entries in the $100k account', () => {
  assert.deepEqual(
    board.holdings.map((h) => h.id),
    ['voo', 'vug', 'nvda', 'aapl', 'msft', 'amzn', 'tsla', 'meta'],
  )
  assert.equal(board.direct.toString(), '30000')
  assert.equal(board.fundAmount.toString(), '70000')
  assert.equal(board.total.toString(), '100000')
  assert.equal(board.covered.toString(), '57462.78753968705')
  assert.equal(board.other.plus(board.covered).toString(), '100000')
  assert.deepEqual(
    board.stocks.map((r) => r.base.toFixed(2)),
    ['15141.38', '12941.24', '10533.81', '6733.57', '4845.50', '4649.25', '2224.29', '393.76'],
  )
  const nvidia = board.stocks[0]
  assert.deepEqual(
    nvidia.paths.map((p) => p.amount.toFixed(2)),
    ['3771.01', '3370.37'],
  )
  assert.equal(nvidia.direct.toFixed(), '8000')
  assert.equal(board.stocks[5].adjustment.toFixed(2), '0.01')
  assert.ok(board.stocks.slice(6).every((r) => r.direct.isZero() && r.base.gt(0)))
  const revised = calculate({ ...example, nvda: '0', other: '1100' })
  assert.equal(revised.total.toFixed(), '93100')
  assert.equal(revised.stocks[0].base.toFixed(2), '7141.38')
  assert.equal(revised.other.minus(board.other).toString(), '1100')
})
test('actual ETF prices drive the chart independently of the eight company estimates', () => {
  assert.equal(board.daily.toFixed(2), '1910.40')
  assert.equal(board.dayRate?.toFixed(2), '1.95')
  assert.equal(board.history[5].toFixed(), '100000')
  assert.equal(board.history[4].toFixed(2), '98089.60')
  assert.deepEqual(
    board.stocks.map((r) => r.delta.toFixed(2)),
    ['369.90', '345.98', '301.70', '126.07', '213.12', '56.51', '11.38', '6.72'],
  )
  for (const r of board.stocks) {
    const single = calculate({ ...blank, [r.id]: r.after })
    assert.equal(single.history[4].toFixed(2), r.close)
    assert.equal(single.history[5].toFixed(2), r.after)
    assert.equal(single.coverage?.toFixed(), '100')
  }
  const one = calculate({ ...blank, voo: quotes.voo[5], other: '200' })
  assert.equal(one.history[4].toFixed(2), '860.95')
  assert.equal(one.daily.toFixed(2), '9.75')
  assert.equal(one.dayRate?.toFixed(2), '1.13')
  assert.equal(calculate({ ...blank, other: '600' }).dayRate, null)
})
test('unallocated, empty, very large and invalid amounts', () => {
  assert.equal(calculate(blank).coverage, null)
  assert.equal(calculate(blank).increase, null)
  assert.equal(calculate({ ...blank, other: '2.20' }).covered.toString(), '0')
  assert.equal(calculate({ ...blank, voo: '$100,000,000.00' }).total.toFixed(0), '100000000')
  for (const x of ['1.999', '100000001', '-10', '3e6', '1..0', 'a', 'Infinity', '=A1'])
    assert.throws(() => calculate({ ...blank, rent: x }))
})

test('CSV exports all 14 measures with dates, amounts, units and sources', () => {
  const rows = exportCsv(board).split('\r\n')
  assert.equal(rows.length, 15)
  assert.match(
    rows.find((r) => r.includes('Medical care'))!,
    /"-0.96","month"/,
  )
  assert.equal(rows.filter((r) => r.includes('one session')).length, 8)
  assert.ok(rows.slice(1).every((r) => r.includes('https:')))
  assert.ok(rows.every((r) => r.split('","').length === 12))
})
test('publisher feeds reject third-party links, markup, duplicates, invalid dates and oversized documents', () => {
  const now = Date.parse('2026-12-20T19:00:00Z')
  const item = (link: string, title = 'New hardware', date = '2026-12-20T01:00:00Z') =>
    '<item><title><![CDATA[' +
    title +
    ']]></title><link>' +
    link +
    '</link><pubDate>' +
    date +
    '</pubDate></item>'
  const url = 'https://blogs.nvidia.com/blog/chip/'
  const data = [
    item(url),
    item(url),
    item(url + 'a', '<script>'),
    item('https://example.org/'),
    item('https://user@blogs.nvidia.com/blog'),
    item(url + 'b', 'B', '2026-12-29'),
    item(url + 'c', 'C', '2026-11-01'),
    item(url + 'd', 'D', 'unknown'),
  ]
  const rows = parsePress('<rss>' + data.join('') + '</rss>', feeds[1], now)
  assert.deepEqual(
    rows.map((r) => r.url),
    [url],
  )
  assert.equal(rows[0].date, '2026-12-19')
  assert.equal(pressDay('2026-12-20T01:00:00Z'), '2026-12-19')
  assert.throws(() => parsePress('<!DOCTYPE x><rss/>', feeds[0]))
  assert.throws(() => parsePress(' '.repeat(1000001), feeds[0]))
  const local = parsePress(
    '<rss>' +
      item('https://missionlocal.org/a', 'Local transit fares') +
      item('https://missionlocal.org/b', 'Local election') +
      '</rss>',
    feeds[4],
    now,
  )
  assert.equal(local.length, 1)
  assert.equal(local[0].stock, null)
  const atom = parsePress(
    '<feed><entry><title>New chips</title><published>2026-12-19T15:00:00Z</published><link rel="alternate" href="https://www.apple.com/newsroom/"/></entry></feed>',
    feeds[0],
    now,
  )
  assert.equal(atom[0].stock, 'aapl')
})
