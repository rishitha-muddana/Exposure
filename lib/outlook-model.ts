import type { Stock } from './dashboard'

// These are language features, never directional rules. Keep the order stable with the saved model.
// Normalization matches scripts/extract-news.py. The same features run in training and in the browser.
const vocabulary: [string, RegExp][] = [
  ['chips', /\b(chips?|semiconductors?|gpus?|processors?|graphics|memory|chipsets?)\b/],
  ['AI', /\b(ai|artificial intelligence|machine learning|deep learning)\b/],
  [
    'trade rules',
    /\b(exports?|imports?|sanctions?|tariffs?|ban(ned|s)?|trade war|restrictions?|controls?)\b/,
  ],
  [
    'regulation',
    /\b(senate|congress|government|regulat\w*|antitrust|ftc|lawmakers?|doj|legislation|rules?)\b/,
  ],
  ['cloud computing', /\b(aws|azure|cloud|data cent(er|re)s?|computing|servers?|infrastructure)\b/],
  [
    'partnerships',
    /\b(partners?|partnerships?|team(s|ed)? up|join(s|ed)? forces|collaborat\w*|alliances?)\b/,
  ],
  [
    'streaming',
    /\b(tv|television|streaming|streams?|podcasts?|videos?|prime video|fire stick|firestick)\b/,
  ],
  [
    'programming',
    /\b(shows|creators?|films?|movies?|series|holiday lineup|entertainment|content|originals?|studios?|titles?)\b/,
  ],
  ['product launches', /\b(launch\w*|debuts?|unveils?|rolls? out|introduc\w*|adds?|releas\w*)\b/],
  [
    'devices',
    /\b(devices?|hardware|glasses|wearables?|headsets?|oculus|vr|virtual reality|augmented reality|smartwatch\w*)\b/,
  ],
  ['expansion', /\b(expand\w*|expansion|extends?|opens?|enters?|rollout)\b/],
  ['supply', /\b(suppl\w*|factories|factory|manufactur\w*|plants?|production|assembly|orders?)\b/],
  [
    'driver assistance',
    /\b(autonomous|self driv\w*|autopilot|hands free|driverless|robo ?taxis?|driver assistance)\b/,
  ],
  ['approvals', /\b(approv\w*|green light|permission|clearance|cleared|permits?)\b/],
  ['Europe', /\b(europe\w*|eu|german\w*|france|italy|britain|uk)\b/],
  ['sales', /\b(sales|revenues?|turnover)\b/],
  ['results', /\b(results?|earnings|eps|q[1-4]|quarter\w*|profits?)\b/],
  ['outlook', /\b(outlook|guidance|forecast\w*|predict\w*|expects?|estimat\w*)\b/],
  [
    'growth',
    /\b(growth|grow\w*|ris(es?|ing)|jump\w*|higher|increases?|gains?|doubles?|surges?|soars?|boost\w*|climb\w*)\b/,
  ],
  [
    'declines',
    /\b(declin\w*|drops?|loss(es)?|fall\w*|lower|cuts?|slip\w*|reduces?|slows?|down|plung\w*|decreas\w*)\b/,
  ],
  ['earnings beats', /\b(beat(s|ing)?|tops|exceeds?|outpac\w*)\b/],
  ['missed targets', /\b(miss(es|ed)?|disappoint\w*|shortfall|below|weak\w*)\b/],
  ['delays', /\b(delay\w*|postpon\w*|paus\w*|cancel\w*|halts?|suspend\w*|shortages?)\b/],
  ['legal disputes', /\b(sue\w*|lawsuits?|courts?|probe\w*|investigat\w*|fines?|legal|settle\w*)\b/],
  ['mergers', /\b(merg\w*|acqui\w*|takeover|buyouts?|bids?)\b/],
  ['contracts', /\b(deals?|contracts?|agreements?|commits?|renew\w*)\b/],
  ['subscriptions', /\b(subscri\w*|memberships?|users?|viewers?|customers?|members?)\b/],
  ['advertising', /\b(ads?|advertis\w*|marketing)\b/],
  ['retail', /\b(retail\w*|stores?|grocer\w*|whole foods|shopping|commerce|marketplace)\b/],
  ['delivery', /\b(shipping|deliver\w*|warehouses?|logistics|fulfillment|drones?)\b/],
  ['China', /\b(china|chinese|beijing|shanghai)\b/],
  ['security', /\b(privac\w*|security|hack\w*|breach\w*|leaks?|malware|cyber\w*)\b/],
  ['phones', /\b(iphones?|phones?|smartphones?|mobile|android|ios)\b/],
  ['vehicle sales', /\b(cars?|suvs?|vehicles?|model [3xsy]|evs?)\b/],
  ['energy', /\b(energy|battery|batteries|charg\w*|solar\w*)\b/],
  ['employment', /\b(layoffs?|laying off|jobs?|hir\w*|workforce|employees?|wages?|union\w*)\b/],
  ['capital spending', /\b(capex|spending|invests?|investing|investments?)\b/],
  ['gaming', /\b(gaming|games?|gamers?|xbox|geforce)\b/],
  ['pricing', /\b(price[sd]?|pricing|fees?|costs?|discounts?|cheaper|expensive)\b/],
  ['competition', /\b(competi\w*|rivals?|vs|versus|challenges?)\b/],
  ['payouts', /\b(dividends?|buybacks?|repurchase\w*)\b/],
  ['leadership', /\b(ceo|cfo|executives?|resigns?|appoints?|steps down)\b/],
]

export type EventRow = [session: number, basisPoints: number, features: number[]]
export type Model = { weights: number[]; rows: Record<Stock, EventRow[]> }
export function features(headline: string) {
  const text = headline.toLowerCase().replace(/[^a-z0-9]+/g, ' ')
  return vocabulary.flatMap(([, pattern], i) => (pattern.test(text) ? [i] : []))
}
export function fit(rows: Model['rows']): Model {
  const all = Object.values(rows).flat()
  const weights = vocabulary.map((_, i) => {
    const count = all.filter((r) => r[2].includes(i)).length
    return Math.log((all.length + 1) / (count + 1)) + 1
  })
  return { weights, rows }
}
export const minSessions = 12
const limit = 30
function quantile(sorted: number[], p: number) {
  const pos = (sorted.length - 1) * p
  const left = Math.floor(pos)
  return Math.round(sorted[left] + (pos - left) * (sorted[Math.ceil(pos)] - sorted[left])) / 100
}

// Sparse inverse-frequency weighted cosine similarity. The label never participates in selection.
export function predict(model: Model, ticker: Stock, title: string) {
  const query = features(title)
  const tags = query.map((i) => vocabulary[i][0])
  const mass = (codes: number[]) => codes.reduce((s, i) => s + model.weights[i], 0)
  const total = mass(query)
  const byDay = new Map<number, { score: number; row: EventRow; common: number[] }>()
  if (total)
    for (const row of model.rows[ticker]) {
      const common = row[2].filter((i) => query.includes(i))
      if (!common.length) continue
      const score = mass(common) / Math.sqrt(total * mass(row[2]))
      if (score < 0.38 || score <= (byDay.get(row[0])?.score ?? 0)) continue
      byDay.set(row[0], { score, row, common })
    }
  const neighbors = [...byDay.values()]
    .sort((a, b) => b.score - a.score || b.row[0] - a.row[0])
    .slice(0, limit)
  const count = neighbors.length
  if (count < minSessions) return { tags, count, estimate: null }
  const ordered = neighbors.map(({ row }) => row[1]).sort((a, b) => a - b)
  const signals = query
    .map((i) => ({ name: vocabulary[i][0], hits: neighbors.filter((n) => n.common.includes(i)).length }))
    .filter((s) => s.hits)
    .sort((a, b) => b.hits - a.hits)
  const bp = ordered.reduce((a, b) => a + b, 0) / count
  return {
    tags,
    count,
    estimate: {
      signals,
      mean: (Math.sign(bp) * Math.round(Math.abs(bp))) / 100,
      low: quantile(ordered, 0.25),
      high: quantile(ordered, 0.75),
      up: ordered.filter((v) => v > 0).length,
      down: ordered.filter((v) => v < 0).length,
      outcomes: neighbors.map(({ row, common }) => ({
        date: String(row[0]).replace(/^(\d{4})(\d{2})/, '$1-$2-'),
        move: row[1] / 100,
        match: common.map((i) => vocabulary[i][0]),
      })),
    },
  }
}
export type Estimate = NonNullable<ReturnType<typeof predict>['estimate']>
