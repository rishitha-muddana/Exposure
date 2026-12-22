import test from 'node:test'
import assert from 'node:assert/strict'
import { seed as b, samples as s, Profile } from '../lib/contracts'
import { money, price, budget, amazon, parseMoney, resolve, check, weight, usd } from '../lib/engine'
const { maya: m, jordan: j, sam } = s
const a = (p: Profile = m, n = 0) => price(b, p, 'amzn', n)
test('F01 • all reported contract examples', () => {
  for (const [p, key, total, share, drop] of [
    [m, 'amzn', '4134.88', '4.13', '-826.98'],
    [m, 'msft', '7942.01', '7.94', '-1588.40'],
    [j, 'amzn', '14451.34', '18.06', '-2890.27'],
    [j, 'msft', '12585.54', '15.73', '-2517.11'],
  ] as const) {
    const x = price(b, p, key, -2000)
    assert.deepEqual([x.total.toFixed(2), x.share?.toFixed(2), x.delta.toFixed(2)], [total, share, drop])
  }
  assert.deepEqual(
    a().rows.map((r) => r.amount?.toString()),
    ['2303.4030933276', '1831.4742558428'],
  )
  assert.equal(a().total.toString(), '4134.8773491704')
  assert.equal(money(a(m, -2000).after), '$3,307.90')
  assert.equal(money(a({ ...m, positions: [m.positions[0]] }).total), '$2,303.40')
  const extra = a({ ...m, positions: [...m.positions, { id: 'add', asset: 'amzn', cents: '500000' }] })
  assert.deepEqual(
    [money(extra.total), money(extra.portfolio), extra.share?.toFixed(2)],
    ['$9,134.88', '$105,000.00', '8.70'],
  )
  assert.equal(money(budget(b, m).delta, true), '+$9.00')
})
test('F02 F14 • reversible scenarios', () => {
  assert.deepEqual(
    [-2000, 1000, 0].map((n) => money(a(m, n).delta, true)),
    ['−$826.98', '+$413.49', '$0.00'],
  )
  assert(a(m, 1234).delta.add(a(m, -1234).delta).isZero())
})
test('F03 • one cent reconciles presentation', () => assert.equal(money(a().adjustment, true), '+$0.01'))
test('F04 • distinct accounts, repeated evidence', () => {
  const row = { ...m.positions[0], cents: '3000000' }
  assert.equal(
    price(
      { ...b, weights: b.weights.concat(b.weights) },
      { ...m, positions: [row, { ...row, id: 'second' }, m.positions[1]] },
      'amzn',
    ).total.toString(),
    a().total.toString(),
  )
})
test('F05 • no compensation in exposure', () => {
  for (const key of ['subscription', 'grant', 'salary'])
    assert(a({ ...m, [key]: '1234' }).total.eq(a().total))
})
test('F06 • empty or outside coverage', () => {
  assert.equal(a(sam).share, null)
  assert(a({ ...m, positions: [{ id: 'z', asset: 'other', cents: '500' }] }).excluded.eq(5))
})
test('F07 • evidence gaps are local', () => {
  const x = { ...b, weights: b.weights.filter((w) => w.id !== 'h-vug-amzn-2512') }
  assert.equal(money(price(x, m, 'amzn').total), '$2,303.40')
  assert(price(x, m, 'amzn').excluded.eq(40000))
  assert(price(x, m, 'msft').excluded.eq(0))
})
test('F08 • cutoff predates publication', () =>
  assert(price({ ...b, cutoff: '2026-02-25' }, m, 'amzn').unknown))
test('F09 • approved amendment and conflict', () => {
  const replacement: (typeof b.sources)[number] = {
    ...b.sources[0],
    id: 'revision',
    supersedes: b.sources[0].id,
  }
  const bundle = {
    ...b,
    sources: [...b.sources, replacement],
    weights: [...b.weights, { ...b.weights[0], id: 'adjusted', source: replacement.id, pct: '4' }],
  }
  assert.equal(weight(bundle, 'voo', 'amzn')?.pct, '4')
  assert.notEqual(weight(b, 'voo', 'amzn')?.pct, '4')
  delete replacement.supersedes
  assert(!weight(bundle, 'voo', 'amzn'))
})
test('F10 • separate AWS assumption', () => {
  assert.equal(amazon(b).halved, '57.172')
  assert(a().delta.isZero())
})
test('F11 • stable order, precision, immutability', () => {
  const copy = structuredClone(m)
  assert.deepEqual(a({ ...m, positions: [...m.positions].reverse() }).total, a().total)
  assert.deepEqual(m, copy)
  assert(usd(parseMoney('$1,000.0')!).eq(1000))
})
test('F12 U07 • malformed values rejected', () => {
  for (const text of ['1,00', '1e3', '-1', '1.555', '100000001', 'NaN', '0,01', 'Infinity'])
    assert.equal(parseMoney(text), null)
  assert.equal(parseMoney('0'), '0')
  for (const change of [{ scope: 'short' }, { fund: 'spy' }, { pct: '1%' }, { unit: 'usd' }])
    assert.throws(() =>
      check({ ...b, weights: [{ ...b.weights[0], ...change }, ...b.weights.slice(1)] }),
    )
})
test('F13 • metro and known budget', () => {
  assert.equal(budget(b, j).delta, null)
  assert.equal(budget(b, sam).delta?.toString(), '6')
  assert.equal(budget(b, { ...m, grocery: undefined }).status, 'Budget needed')
})
test('F15 • ambiguity stays unresolved', () =>
  assert.equal(resolve('Corp', { amzn: ['Corp'], msft: ['Corp'] }), undefined))
