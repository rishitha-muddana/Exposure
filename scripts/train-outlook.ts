import { readFileSync, writeFileSync } from 'node:fs'
import { stockIds, type Stock } from '../lib/dashboard'
import { features, fit, predict, type Model } from '../lib/outlook-model'
import { storyFor } from '../lib/stories'

const pairs = JSON.parse(readFileSync(process.argv[2], 'utf8')) as [Stock, number, string, number][]
const split = 20190101
function build(until: number) {
  const rows = Object.fromEntries(stockIds.map((id) => [id, []])) as unknown as Model['rows']
  const seen = new Set<string>()
  for (const [id, date, headline, move] of pairs) {
    if (date >= until) continue
    const tags = features(headline)
    if (!tags.length) continue
    const key = [id, date, ...tags].join('/')
    if (seen.has(key)) continue
    seen.add(key)
    rows[id].push([date, move, tags])
  }
  return fit(rows)
}
// Freeze the training set and its feature weights before the first evaluation session.
// Take the first deterministically sorted article per ticker/session, even if we abstain.
const frozen = build(split)
const seen = new Set<string>()
let n = 0,
  hits = 0,
  up = 0,
  error = 0,
  flatError = 0
for (const [id, date, headline, bp] of pairs) {
  if (date < split || seen.has(id + date)) continue
  seen.add(id + date)
  const result = predict(frozen, id, headline).estimate
  if (!result) continue
  n++
  hits += Number(Math.sign(result.mean) === Math.sign(bp))
  up += Number(bp > 0)
  error += Math.abs(result.mean - bp / 100)
  flatError += Math.abs(bp / 100)
}
if (!n) throw Error('No scored holdout sessions')
const model = build(Infinity)
const all = Object.values(model.rows).flat()
const validation = {
  split,
  first: Math.min(...all.map((r) => r[0])),
  last: Math.max(...all.map((r) => r[0])),
  events: all.length,
  sessions: stockIds.reduce((s, id) => s + new Set(model.rows[id].map((r) => r[0])).size, 0),
  tested: seen.size,
  n,
  hits,
  up,
  mae: +(error / n).toFixed(3),
  flatMae: +(flatError / n).toFixed(3),
}
console.log(validation)
for (const id of stockIds) {
  const result = predict(model, id, storyFor(id).title)
  const e = result.estimate
  console.log(
    id,
    result.count,
    e?.mean,
    e?.low,
    e?.high,
    e?.up,
    e?.signals.map((s) => s.name + ' ' + s.hits),
  )
}
writeFileSync('data/outlook.json', JSON.stringify(model) + '\n')
writeFileSync('data/outlook-validation.json', JSON.stringify(validation, null, 2) + '\n')
