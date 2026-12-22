import { D, money, parseMoney, sum, usd } from './engine'

// CPI-U, non-seasonally-adjusted, Table 1, August 2025 to August 2026.
// Store by series, never by chart position. Negative observations are meaningful.
export const categories = {
  rent: ['Rent', 'Rent of primary residence', 'rent'],
  dining: ['Dining out', 'Food away from home', 'restaurant prices'],
  health: ['Health care', 'Medical care', 'medical costs'],
  groceries: ['Groceries', 'Food at home', 'grocery prices'],
  clothing: ['Clothing', 'Apparel', 'clothing prices'],
  gas: ['Gasoline', 'Gasoline (all types)', 'gas prices'],
} as const
export const regions = {
  'San Francisco': {
    area: 'San Francisco–Oakland–Hayward, CA',
    url: 'https://www.bls.gov/regions/west/news-release/2026/consumerpriceindex_sanfrancisco_20260911.htm',
    rate: {
      rent: 2.6,
      dining: 4.1,
      health: -0.4,
      groceries: 2.2,
      clothing: 1.8,
      gas: 22.2,
    },
  },
}
export const metro = 'San Francisco' as const
const filing = (title: string, n: string) => ({
  title,
  accession: '0000036405-26-000' + n,
  period: '2026-09-30',
  published: '2026-11-27',
  url:
    'https://www.sec.gov/Archives/edgar/data/36405/000003640526000' +
    n +
    '/xslFormNPORT-P_X01/primary_doc.xml',
})
export const funds = {
  voo: filing('Vanguard 500 Index Fund', '657'),
  vug: filing('Vanguard Morningstar Growth Index Fund', '654'),
}
export const fundIds = ['voo', 'vug'] as const
// Part C.2, fraction of net assets expressed as percentage points. Matched by ISIN.
export const companies = {
  nvda: {
    name: 'NVIDIA',
    isin: 'US67066G1040',
    color: '#315bdb',
    voo: '8.380020386411',
    vug: '13.48146779643',
  },
  aapl: {
    name: 'Apple',
    isin: 'US0378331005',
    color: '#138270',
    voo: '7.369375189124',
    vug: '12.50006982307',
  },
  msft: {
    name: 'Microsoft',
    isin: 'US5949181045',
    color: '#7742ce',
    voo: '5.774790374658',
    vug: '9.740617343338',
  },
  amzn: {
    name: 'Amazon',
    isin: 'US0231351067',
    color: '#c57512',
    voo: '3.708144836320',
    vug: '4.259616760393',
  },
  tsla: {
    name: 'Tesla',
    isin: 'US88160R1014',
    color: '#d94355',
    voo: '1.516161334576',
    vug: '2.652914610658',
  },
  meta: {
    name: 'Meta',
    isin: 'US30303M1027',
    color: '#196bc6',
    voo: '2.424781198349',
    vug: '4.232376484505',
  },
  avgo: {
    name: 'Broadcom',
    isin: 'US11135F1012',
    color: '#ba3166',
    voo: '2.533513574312',
    vug: '4.336844137643',
  },
  nflx: {
    name: 'Netflix',
    isin: 'US64110L1061',
    color: '#af242e',
    voo: '0.439257191194',
    vug: '0.784363849812',
  },
} as const
// Regular session closes in USD. Use Close, not the dividend-adjusted column.
export const sessions = [
  '2026-12-11',
  '2026-12-14',
  '2026-12-15',
  '2026-12-16',
  '2026-12-17',
  '2026-12-18',
] as const
export const quotes = {
  nvda: ['127.53', '123.62', '119.22', '123.28', '137.77', '141.22'],
  aapl: ['338.65', '332.67', '327.68', '326.57', '328.73', '337.76'],
  msft: ['439.91', '428.19', '422.28', '422.29', '439.20', '452.15'],
  amzn: ['252.39', '253.28', '250.87', '250.29', '259.43', '264.38'],
  tsla: ['349.17', '362.57', '366.18', '363.56', '376.03', '393.33'],
  nflx: ['61.89', '59.41', '58.57', '59.60', '60.48', '61.53'],
  meta: ['687.34', '659.14', '657.72', '677.91', '703.80', '712.46'],
  avgo: ['350.80', '348.12', '349.95', '360.68', '389.05', '391.05'],
  voo: ['648.43', '641.02', '633.02', '639.83', '660.95', '670.70'],
  vug: ['78.16', '77.15', '76.30', '77.45', '80.85', '82.40'],
} as const
export const quoteUrl = (id: keyof typeof quotes) =>
  'https://finance.yahoo.com/quote/' +
  id.toUpperCase() +
  '/history/?period1=1796965200&period2=1797742800'
export const marketDate = sessions[5]
export type Cost = keyof typeof categories
export type Stock = keyof typeof companies
export type Topic = Cost | Stock
export type Fund = keyof typeof funds
export type Asset = Fund | Stock | 'other'
export const costIds = Object.keys(categories) as Cost[]
export const stockIds = Object.keys(companies) as Stock[]
export const assetIds: Asset[] = [...fundIds, ...stockIds, 'other']
export const topics = [...costIds, ...stockIds]
export type Amounts = Record<Asset | Cost, string>
export const example: Amounts = {
  rent: '2800',
  dining: '340',
  groceries: '600',
  health: '240',
  gas: '180',
  clothing: '140',
  voo: '45000',
  vug: '25000',
  nvda: '8000',
  aapl: '6500',
  msft: '5500',
  amzn: '4000',
  tsla: '3500',
  meta: '2500',
  avgo: '0',
  nflx: '0',
  other: '0',
}
export const blank = Object.fromEntries(Object.keys(example).map((key) => [key, '0'])) as Amounts
export function dollars(raw: string) {
  const cents = parseMoney(raw.trim() || '0')
  if (cents === null) throw new RangeError('Enter $0 to $100,000,000 with up to two decimal places.')
  return usd(cents)
}
export function pct(n: InstanceType<typeof D> | number, places = 1, sign = true) {
  const v = new D(n).toDP(places)
  return (v.lt(0) ? '−' : sign && v.gt(0) ? '+' : '') + v.abs().toFixed(places) + '%'
}
export function day(iso: string, year = false) {
  return new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    year: year ? 'numeric' : undefined,
  })
}
export function calculate(amounts: Amounts, annual = false) {
  const assets = Object.fromEntries(assetIds.map((id) => [id, dollars(amounts[id])])) as Record<
    Asset,
    InstanceType<typeof D>
  >
  const total = sum(Object.values(assets))
  const stocks = stockIds.map((id) => {
    const c = companies[id]
    const paths = fundIds.map((key) => ({
      key,
      amount: assets[key].mul(c[key]).div(100),
      balance: assets[key],
      weight: c[key],
    }))
    const base = sum([...paths.map((p) => p.amount), assets[id]])
    const close = quotes[id][4],
      after = quotes[id][5]
    const rate = new D(after).minus(close).mul(100).div(close)
    const previous = base.mul(close).div(after)
    const delta = base.minus(previous)
    const market = { close, after, previous, date: sessions[4], next: marketDate, prices: quoteUrl(id) }
    const share = total.gt(0) ? base.div(total).mul(100) : new D(0)
    const adjustment = base
      .toDP(2)
      .minus(sum(paths.map((p) => p.amount.toDP(2))))
      .minus(assets[id])
    return {
      kind: 'stock' as const,
      id,
      base,
      rate,
      delta,
      share,
      paths,
      adjustment,
      direct: assets[id],
      ...c,
      ...market,
    }
  })
  const costs = costIds.map((id) => {
    const monthly = dollars(amounts[id])
    const base = monthly.mul(annual ? 12 : 1)
    const rate = new D(regions[metro].rate[id])
    const delta = base.mul(rate).div(100)
    const [name, series, subject] = categories[id]
    return {
      kind: 'cost' as const,
      id,
      monthly,
      base,
      rate,
      delta,
      name,
      series,
      subject,
      date: '2026-09-11',
      after: base.plus(delta),
    }
  })
  const spending = sum(costs.map((r) => r.base)),
    change = sum(costs.map((r) => r.delta))
  const covered = sum(stocks.map((r) => r.base))
  // The account value uses the securities in the account exactly once.
  // The issuer calculations above are a different view of the same dollars.
  const holdings = assetIds
    .filter((id) => assets[id].gt(0))
    .map((id) => {
      const balance = assets[id]
      const history = sessions.map((_, i) =>
        id === 'other' ? balance : balance.mul(quotes[id][i]).div(quotes[id][5]),
      )
      const label =
        id === 'other'
          ? 'Other holdings'
          : id === 'voo' || id === 'vug'
            ? funds[id].title
            : companies[id].name
      const change = balance.minus(history[4])
      return {
        id,
        balance,
        history,
        label,
        change,
        rate: change.mul(100).div(history[4]),
        share: balance.div(total).mul(100),
        kind: id === 'other' ? 'Other' : id === 'voo' || id === 'vug' ? 'Fund' : 'Stock',
      }
    })
  const history = sessions.map((_, i) => sum(holdings.map((h) => h.history[i])))
  const tracked = total.minus(assets.other)
  const daily = total.minus(history[4])
  const dayRate = tracked.gt(0) ? daily.mul(100).div(history[4]) : null
  const direct = sum(stocks.map((r) => r.direct))
  const fundAmount = assets.voo.plus(assets.vug)
  return {
    holdings,
    history,
    tracked,
    daily,
    dayRate,
    direct,
    fundAmount,
    costs,
    stocks,
    assets,
    metro,
    annual,
    total,
    covered,
    other: total.minus(covered),
    coverage: total.gt(0) ? covered.div(total).mul(100) : null,
    spending,
    change,
    revised: spending.plus(change),
    increase: spending.gt(0) ? change.div(spending).mul(100) : null,
    unit: annual ? 'yr' : 'mo',
    period: annual ? 'year' : 'month',
    // Alternate the two charts in their original order. A monthly change and
    // a single session move should never be ranked against each other.
    rows: stocks.flatMap((stock, i) => (i < costs.length ? [costs[i], stock] : [stock])),
  }
}
export type Board = ReturnType<typeof calculate>
export type Entry = Board['rows'][number]
export type Expense = Board['costs'][number]
export type Holding = Board['stocks'][number]
export function phrase(row: Entry) {
  return row.kind === 'cost'
    ? metro +
        ' ' +
        row.subject +
        (row.rate.isNegative() ? ' fell ' : ' rose ') +
        pct(row.rate, 1, false).replace('−', '')
    : row.name + ' shares ' + (row.rate.isNegative() ? 'fell ' : 'rose ') + pct(row.rate.abs(), 2, false)
}
export function amount(n: InstanceType<typeof D>) {
  return money(n, false, true)
}
export function formula(r: Entry) {
  return (
    amount(r.kind === 'stock' ? r.previous : r.base) +
    ' × ' +
    pct(r.rate, r.kind === 'cost' ? 1 : 2, false)
  )
}
export function exportCsv(b: Board) {
  const csv = [
    [
      'Report',
      'Report or close date',
      'Period or close dates',
      'Measure',
      'Base USD',
      'Rate percent',
      'Impact USD',
      'Impact period',
      'Source',
      'Prices',
      'VOO N-PORT',
      'VUG N-PORT',
    ],
    ...b.rows.map((r) => [
      phrase(r),
      r.kind === 'cost' ? r.date : r.next,
      r.kind === 'cost' ? 'Aug 2025 to Aug 2026' : r.date + ' to ' + r.next,
      r.kind === 'cost' ? r.series : r.id.toUpperCase() + ' close to close',
      (r.kind === 'cost' ? r.base : r.previous).toString(),
      r.rate.toFixed(10),
      r.delta.toFixed(2),
      r.kind === 'cost' ? b.period : 'one session',
      r.kind === 'cost' ? regions[b.metro].url : r.prices,
      ...(r.kind === 'stock' ? [r.prices, funds.voo.url, funds.vug.url] : ['', '', '']),
    ]),
  ]
  return csv
    .map((line) => line.map((value) => '"' + value.replaceAll('"', '""') + '"').join(','))
    .join('\r\n')
}

// These comparisons use the same dates and balances as the underlying ledger.
export function rentScenario(board: Board, flat: boolean) {
  if (!flat) return { costs: board.costs, change: board.change, revised: board.revised }
  const costs = board.costs.map((c) =>
    c.id === 'rent' ? { ...c, rate: new D(0), delta: new D(0), after: c.base } : c,
  )
  const change = sum(costs.map((c) => c.delta))
  return { costs, change, revised: board.spending.plus(change) }
}
export function priceReturn(start: InstanceType<typeof D>, end: InstanceType<typeof D>) {
  return start.gt(0) ? end.minus(start).div(start).mul(100) : null
}
export function benchmark(board: Board) {
  const portfolio = board.history.map((v) => priceReturn(board.history[0], v))
  const fund = quotes.voo.map((v) => priceReturn(new D(quotes.voo[0]), new D(v))!)
  return { portfolio, fund }
}
export function priceWindow(stock: Stock, week: boolean) {
  const series = quotes[stock].slice(week ? 0 : 4).map((v) => new D(v))
  return { series, rate: priceReturn(series[0], series[series.length - 1])! }
}
