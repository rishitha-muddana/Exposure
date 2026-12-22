import { writeFileSync } from 'node:fs'
import { cpus, platform, arch } from 'node:os'
import { D, sum } from '../lib/engine'
import { digest } from '../lib/server/store'
import { seed } from '../lib/contracts'
let state = 8675309
function random() {
  state = (Math.imul(1664525, state) + 1013904223) >>> 0
  return state / 4294967296
}
const weights = Array.from({ length: 32 }, () => new D(random().toFixed(6)).times(10).toString())
const reverse = weights.map(() => new Set<number>())
const profiles = Array.from({ length: 10000 }, (_, p) =>
  Array.from({ length: 10 }, () => {
    const f = Math.floor(random() * weights.length)
    reverse[f].add(p)
    return { f, cents: String(Math.floor(random() * 10000000)) }
  }),
)
const all = profiles.map((_, i) => i)
function rebuild(w: string[], ids: number[], from: string[]) {
  const result = from.slice()
  for (const i of ids)
    result[i] = sum(profiles[i].map(({ f, cents }) => new D(cents).mul(w[f]).div(10000))).toString()
  return result
}
const baseline = rebuild(weights, all, [])
function timed(fn: () => string[]) {
  const start = performance.now(),
    values = fn()
  return { elapsed: performance.now() - start, values }
}
function stats(values: number[]) {
  return { median: values.sort((a, b) => a - b)[2], min: values[0], max: values.at(-1), ms: values }
}
function trial(keys: number[]) {
  const w = weights.map((v, k) => (keys.includes(k) ? new D(v).plus('0.1').toString() : v))
  const partial = () => {
    const ids = new Set<number>()
    w.forEach((v, i) => {
      if (weights[i] !== v) reverse[i].forEach((id) => ids.add(id))
    })
    return rebuild(w, [...ids], baseline)
  }
  const full = () => rebuild(w, all, [])
  const a: number[] = [],
    b: number[] = []
  for (let i = -1; i < 5; i++) {
    const [first, second] = i % 2 ? [timed(partial), timed(full)] : [timed(full), timed(partial)]
    if (digest(first.values) !== digest(second.values)) throw Error('Divergence')
    if (i >= 0) {
      a.push(i % 2 ? first.elapsed : second.elapsed)
      b.push(i % 2 ? second.elapsed : first.elapsed)
    }
  }
  const affected = new Set(keys.flatMap((k) => [...reverse[k]])).size
  return {
    affected,
    share: affected / all.length,
    rows: profiles.flat().filter((r) => keys.includes(r.f)).length,
    selective: stats(a),
    full: stats(b),
    equivalent: true,
  }
}
const report = {
  engine: seed.version,
  source: 'synthetic-v1',
  date: new Date().toISOString(),
  seed: 8675309,
  profiles: 10000,
  rows: 100000,
  environment: [process.version, platform(), arch(), cpus()[0].model],
  method:
    'One warm-up pair then five alternating pairs. Milliseconds include invalidation and copying but exclude data setup and equality checks.',
  single: trial([0]),
  duplicate: trial([]),
  broad: trial(weights.map((_, i) => i)),
  peakRssKiB: process.resourceUsage().maxRSS,
}
writeFileSync('data/benchmark.json', JSON.stringify(report, null, 2) + '\n')
console.log(report)
