import Decimal from 'decimal.js'
import {
  Bundle,
  bundleSchema,
  Issuer,
  Key,
  Position,
  Profile,
  Weight,
  household,
  metro,
  registry,
  seed,
  source,
  eventFor,
} from './contracts'
export const D = Decimal.clone({ precision: 60, rounding: Decimal.ROUND_HALF_UP, toExpNeg: -40 })
export const usd = (cents: string) => new D(cents).div(100)
export const sum = (values: Decimal[]) => values.reduce((v, n) => v.plus(n), new D(0))
export function money(n: Decimal | null | undefined, signed = false, compact = false) {
  if (n == null) return '—'
  const v = n.toDP(2)
  const [integer, rem] = v.abs().toFixed(2).split('.')
  return (
    (v.lt(0) ? '−' : signed && v.gt(0) ? '+' : '') +
    '$' +
    integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',') +
    (compact && rem === '00' ? '' : '.' + rem)
  )
}
export const cash = (cents?: string) => (cents ? money(usd(cents), false, true) : 'Undisclosed')
export function parseMoney(input: string) {
  const t = input.trim()
  if (!/^\$?(?:\d{1,9}|\d{1,3}(?:,\d{3}){1,2})(?:\.\d{1,2})?$/.test(t)) return null
  const n = new D(t.replace(/[$,]/g, ''))
  return n.lte(100000000) ? n.mul(100).toFixed(0) : null
}
export function resolve(
  alias: string,
  aliases: Record<Issuer, string[]> = {
    amzn: ['Amazon.com Inc', registry.amzn.name],
    msft: ['Microsoft Corp', registry.msft.name],
  },
) {
  const matches = (Object.keys(aliases) as Issuer[]).filter((k) => aliases[k].includes(alias))
  return matches.length === 1 ? matches[0] : undefined
}
export function weight(b: Bundle, f: Weight['fund'], issuer: Issuer) {
  const valid = b.weights.filter((w) => {
    const s = source(b, w.source)
    return (
      s &&
      s.key === f &&
      w.fund === f &&
      w.issuer === issuer &&
      w.instrument === registry[issuer].isin &&
      w.scope === 'long_common_equity' &&
      w.unit === 'percent' &&
      s.period <= b.cutoff &&
      s.published <= b.cutoff
    )
  })
  const latest = valid
    .map((w) => source(b, w.source).period)
    .sort()
    .at(-1)
  const revisions = valid.filter((w) => source(b, w.source).period === latest)
  const active = revisions.filter(
    (v) => !revisions.some((o) => source(b, o.source).supersedes === v.source),
  )
  if (new Set(active.map((w) => w.pct)).size !== 1) return undefined
  return active.sort((a, c) => a.id.localeCompare(c.id))[0]
}
export type Path = {
  asset: Position['asset']
  positions: Position[]
  balance: Decimal
  amount: Decimal | null
  observation?: Weight
}
export function price(b: Bundle, input: Profile, key: Issuer, bps = 0) {
  if (!Number.isInteger(bps) || Math.abs(bps) > 5000) throw Error('Invalid stock assumption')
  const p = household.parse(input)
  const rows: Path[] = []
  const positions = p.positions.filter((r) => r.cents !== '0').sort((u, v) => u.id.localeCompare(v.id))
  const portfolio = sum(positions.map((r) => usd(r.cents)))
  for (const asset of ['voo', 'vug', key, 'other'] as const) {
    const group = positions.filter((r) => r.asset === asset)
    if (!group.length) continue
    const observation = asset === 'voo' || asset === 'vug' ? weight(b, asset, key) : undefined
    const balance = sum(group.map((r) => usd(r.cents)))
    const amount = asset === key ? balance : observation ? balance.times(observation.pct).div(100) : null
    rows.push({ asset, positions: group, balance, observation, amount })
  }
  rows.sort((u, v) => (v.amount ?? new D(0)).cmp(u.amount ?? 0) || u.asset.localeCompare(v.asset))
  const direct = rows.find((r) => r.asset === key)?.balance ?? new D(0)
  const total = sum(rows.map((r) => r.amount ?? new D(0)))
  const excluded = sum(rows.filter((r) => !r.amount).map((r) => r.balance))
  const unknown = excluded.gt(0) && !rows.some((r) => r.amount)
  const delta = total.mul(bps).div(10000)
  const context = [
    ...(p.job === key
      ? [
          { kind: 'employment', cadence: 'annual', cents: p.salary },
          ...(p.grant !== undefined
            ? [{ kind: 'unvested', cadence: 'conditional', cents: p.grant }]
            : []),
        ]
      : []),
    ...(key === 'amzn' && p.subscription !== undefined
      ? [{ kind: 'merchant', cadence: 'monthly', cents: p.subscription }]
      : []),
  ]
  const share = unknown || portfolio.isZero() ? null : total.mul(100).div(portfolio)
  const adjustment = total.toDP(2).minus(sum(rows.map((r) => r.amount?.toDP(2) ?? new D(0))))
  return {
    kind: 'stock' as const,
    key,
    portfolio,
    total,
    direct,
    indirect: total.minus(direct),
    excluded,
    covered: portfolio.minus(excluded),
    unknown,
    share,
    rows,
    context,
    delta,
    after: total.plus(delta),
    adjustment,
    bps,
    connections: rows.flatMap((r) =>
      r.positions.map((pos) => ({
        id: pos.id + '-' + (r.observation?.id ?? key),
        input: pos.id,
        path: [r.asset, key],
        weight: r.observation?.id,
        source: r.observation?.source,
        amount: r.amount?.mul(pos.cents).div(r.balance.mul(100)) ?? null,
        origin: p.id === 'local' ? 'local' : 'sample',
        status: r.amount ? 'measured' : 'unknown',
      })),
    ),
    caveat: excluded.gt(0)
      ? 'Only known contributions are included. The denominator includes every entered investment.'
      : 'Only Amazon and Microsoft are covered in these funds.',
  }
}
export type Stock = ReturnType<typeof price>
export function metric(b: Bundle, id: string) {
  return new D(b.metrics.find((m) => m.id === id)!.value)
}
export function amazon(b: Bundle) {
  const [s, t, i, u] = ['awsSales', 'sales', 'awsIncome', 'income'].map((id) => metric(b, id))
  return {
    sales: s.div(t).times(100).toFixed(0),
    income: i.div(u).times(100).toFixed(0),
    halved: u.minus(i.div(2)).div(1000).toFixed(3),
  }
}
export function budget(b: Bundle, input: Profile, bps?: number) {
  const p = household.parse(input)
  const reported = metric(b, 'food')
  if (bps !== undefined && (!Number.isInteger(bps) || bps < -1000 || bps > 2000 || bps % 10))
    throw Error('Invalid budget rate')
  const rate = bps === undefined ? reported : new D(bps).div(100)
  const status =
    p.metro !== metro
      ? 'Outside this local comparison'
      : p.grocery === undefined
        ? 'Budget needed'
        : 'Illustration'
  const base = status === 'Illustration' ? usd(p.grocery!) : null
  const delta = base?.mul(rate).div(100) ?? null
  return {
    kind: 'budget' as const,
    key: 'sea' as const,
    base,
    delta,
    after: base?.add(delta!) ?? null,
    reported,
    rate,
    status,
    source: eventFor(b, 'sea').source,
  }
}
export function assess(b: Bundle, p: Profile, key: Key, bps?: number) {
  return key === 'sea' ? budget(b, p, bps) : price(b, p, key, bps)
}
export type Result = ReturnType<typeof assess>
export const tier = (r: Result) =>
  r.kind === 'budget'
    ? r.delta !== null
      ? 1
      : r.status === 'Budget needed'
        ? 2
        : 3
    : r.total.gt(0)
      ? 1
      : r.context.length
        ? 2
        : 3
export function check(input: unknown) {
  const b = bundleSchema.parse(input)
  for (const list of [b.sources, b.metrics, b.weights, b.events])
    if (new Set(list.map((v) => v.id)).size !== list.length) throw Error('Duplicate record')
  for (const s of b.sources)
    if (s.period > s.published || s.published > b.cutoff || s.url.includes('@'))
      throw Error('Unusable observation')
  for (const w of b.weights)
    if (
      !new D(w.pct).gt(0) ||
      new D(w.pct).gt(100) ||
      source(b, w.source)?.kind !== 'N-PORT' ||
      w.instrument !== registry[w.issuer].isin ||
      source(b, w.source).key !== w.fund
    )
      throw Error('Unverified position')
  for (const f of ['voo', 'vug'] as const) {
    const a = weight(b, f, 'amzn'),
      m = weight(b, f, 'msft')
    if (!a || !m || a.source !== m.source || new D(a.pct).add(m.pct).gt(100))
      throw Error('Incomplete fund pair')
  }
  if (b.metrics.length !== seed.metrics.length || b.events.length !== 3)
    throw Error('Incomplete edition')
  for (const ref of seed.events) {
    const e = eventFor(b, ref.key),
      s = source(b, e.source)
    if (
      s.key !== source(seed, ref.source).key ||
      e.metrics.join() !== ref.metrics.join() ||
      !e.id.startsWith(ref.key === 'sea' ? 'seattle-' : ref.key === 'amzn' ? 'amazon-' : 'microsoft-')
    )
      throw Error('Event mismatch')
    for (const id of e.metrics) {
      const row = b.metrics.find((v) => v.id === id)!,
        expected = seed.metrics.find((v) => v.id === id)!
      const parent = source(b, row.source)
      if (
        row.unit !== expected.unit ||
        parent.key !== source(seed, expected.source).key ||
        parent.period !== s.period ||
        row.start >= parent.period ||
        (ref.key !== 'sea' && (row.start !== expected.start || parent.period !== '2025-12-31')) ||
        (['sales', 'income', 'revenue'].includes(id) && metric(b, id).lte(0))
      )
        throw Error('Metric mismatch')
    }
  }
  return b
}
