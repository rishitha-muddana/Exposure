import {
  Bundle,
  Key,
  Profile,
  Sample,
  eventFor,
  names,
  sampleIds,
  source,
  symbols,
  date,
} from './contracts'
import { amazon, metric, Result, money, cash, tier, assess, D } from './engine'
export type View = { profile: Sample; chapter: string; compare?: Sample; shock?: number }
export const initial: View = { profile: 'maya', chapter: 'news' }
export const stages = (k: Key) =>
  (k === 'sea'
    ? [
        ['news', 'The index', 0],
        ['match', 'The area', 5],
        ['trace', 'The budget', 10],
        ['hypothesis', 'What if?', 15],
        ['recap', 'Recap', 22],
      ]
    : [
        ['news', 'The news', 0],
        ['surprise', 'The surprise', 6],
        ['trace', 'The trace', 12],
        ['context', 'Other ties', 21],
        ['hypothesis', 'What if?', 27],
        ['recap', 'Recap', 36],
      ]
  ).map(([id, name, t]) => ({ id: String(id), name: String(name), t: Number(t) }))
export const duration = (k: Key) => (k === 'sea' ? 28 : 42)
export function decode(q: Record<string, string | string[] | undefined>, k: Key): View | null {
  if (
    Object.keys(q).some(
      (key) => !['profile', 'compare', 'shock', 'chapter'].includes(key) || typeof q[key] !== 'string',
    )
  )
    return null
  const profile = (q.profile ?? 'maya') as Sample,
    compare = q.compare as Sample | undefined,
    chapter = (q.chapter ?? 'news') as string
  if (
    !sampleIds.includes(profile) ||
    (compare !== undefined && (!sampleIds.includes(compare) || compare === profile)) ||
    !stages(k).some((c) => c.id === chapter)
  )
    return null
  const shock = q.shock === undefined ? undefined : Number(q.shock)
  if (
    shock !== undefined &&
    (String(shock) !== q.shock ||
      !Number.isInteger(shock) ||
      (k === 'sea' ? shock < -1000 || shock > 2000 || shock % 10 !== 0 : Math.abs(shock) > 5000))
  )
    return null
  return { profile, compare, chapter, shock }
}
export function storyUrl(b: Bundle, k: Key, v?: View) {
  const root = '/story/' + b.id + '/' + eventFor(b, k).id
  if (!v) return root
  const q = new URLSearchParams({ profile: v.profile, chapter: v.chapter })
  if (v.shock !== undefined) q.set('shock', String(v.shock))
  if (v.compare) q.set('compare', v.compare)
  return root + '?' + q
}
export const rate = (bps: number) => new D(bps).div(100).toString().replace('-', '−') + '%'
export function headline(b: Bundle, k: Key) {
  const a = amazon(b),
    e = eventFor(b, k)
  const v = metric(b, 'food')
  return k === 'amzn'
    ? 'AWS generated ' + a.sales + '% of Amazon’s sales and ' + a.income + '% of its operating income.'
    : k === 'msft'
      ? 'Microsoft reported $' +
        metric(b, 'revenue') +
        ' billion in quarterly revenue, up ' +
        metric(b, 'growth') +
        '% year over year.'
      : 'Seattle-area grocery prices ' +
        (v.lt(0) ? 'fell ' : 'rose ') +
        v.abs() +
        '% over the year ending ' +
        date(source(b, e.source).period) +
        '.'
}
export function reason(r: Result) {
  if (r.kind === 'budget')
    return r.status === 'Illustration' ? 'Seattle area · Grocery budget' : r.status
  const funds = r.rows.filter((v) => v.observation).map((v) => v.asset.toUpperCase())
  return (
    [
      r.direct.gt(0) ? 'Direct shares' : '',
      funds.length ? 'Held through ' + funds.join(' and ') : '',
      r.context.some((c) => c.kind === 'employment')
        ? 'Employer connection'
        : r.context.length
          ? 'Subscription'
          : '',
    ]
      .filter(Boolean)
      .join(' · ') || 'No documented connection'
  )
}
export function ranked(b: Bundle, p: Profile) {
  return b.events
    .map((e) => {
      const r = assess(b, p, e.key)
      return { e, r, t: tier(r), s: source(b, e.source) }
    })
    .sort(
      (a, c) => a.t - c.t || c.s.published.localeCompare(a.s.published) || a.e.id.localeCompare(c.e.id),
    )
}
export function captions(b: Bundle, p: Profile, r: Result, shock?: number) {
  const who = names[p.id],
    news = headline(b, r.key)
  const when = 'Report published ' + date(source(b, eventFor(b, r.key).source).published) + '.'
  const change = money(r.delta, true)
  const intro = eventFor(b, r.key).variant === 1 ? when + ' ' + news : news
  if (r.kind === 'budget')
    return [
      intro,
      r.status === 'Outside this local comparison'
        ? 'This index covers Seattle–Tacoma–Bellevue. Your region differs or is undisclosed.'
        : 'The household is in the Seattle–Tacoma–Bellevue area.',
      r.base ? 'The starting monthly grocery budget is ' + money(r.base) + '.' : r.status,
      shock === undefined
        ? 'Try a different grocery change, or keep the reported rate.'
        : 'Hypothetical change of ' + rate(shock) + '. The published rate stays at ' + r.reported + '%.',
      r.delta
        ? (shock === undefined ? 'Illustrative' : 'Hypothetical') +
          ' difference of ' +
          change +
          ' per month. Your basket can differ.'
        : r.status,
    ]
  const firm = symbols[r.key]
  const answer = r.unknown
    ? 'The holding is unknown.'
    : r.total.isZero()
      ? 'No measured holding in the entered investments.'
      : money(r.total) +
        ' in ' +
        firm +
        ' across ' +
        r.rows.filter((x) => x.amount).length +
        ' investment path' +
        (r.rows.filter((x) => x.amount).length === 1 ? '' : 's') +
        '.'
  return [
    intro,
    who +
      (p.id === 'local' ? ' hold ' : ' holds ') +
      money(r.direct, false, true) +
      ' in direct ' +
      firm +
      ' shares.',
    answer,
    p.job === r.key
      ? 'A stock move alone tells us nothing about changes to annual pay' +
        (p.salary ? ' of ' + cash(p.salary) : '') +
        '. Any unvested award stays separate.'
      : r.context.length
        ? 'A subscription is a monthly expense. It creates no ownership.'
        : 'The inputs show no employment tie to ' + firm + '.',
    shock === undefined
      ? 'Choose a stock move to see what could change, or continue with the reported figures.'
      : r.unknown
        ? 'The effect is unknown.'
        : 'Hypothetical ' + rate(shock) + ' stock move. The known holding changes by ' + change + '.',
    answer +
      ' ' +
      (shock !== undefined && !r.unknown ? 'Hypothetical change of ' + change + '. ' : '') +
      when,
  ]
}
