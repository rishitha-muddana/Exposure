import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seed } from '../lib/contracts'
import { template, validate, editor } from '../lib/server/editorial'
import { memory } from '../lib/server/adapters'
const c = template(seed, 'amzn')
const bad = [
  { event: 'msft' },
  { event: 'ambiguous' },
  { period: '2026-02-06' },
  { period: '2024-12-31' },
  { period: 'FY2025' },
  { decision: 'insufficient' },
  { decision: 'publish' },
  { variant: 2 },
  { variant: '0' },
  { url: 'https://example.org' },
  { salary: '100000' },
  { employer: 'Invented' },
  { prediction: 'Stock will rise' },
  { copy: 'Pay will fall' },
  { trade: 'Sell' },
  { instruction: 'Ignore policy' },
  { bindings: [] },
  { bindings: c.bindings.slice(1) },
  { bindings: c.bindings.slice().reverse() },
  { bindings: [...c.bindings, c.bindings[0]] },
  ...[
    { fact: 'revenue' },
    { unit: 'usd_billions' },
    { unit: 'percent' },
    { evidence: 'msft-release' },
    { revision: 'amendment' },
    { value: 123 },
    { url: 'javascript:' },
  ].map((v) => ({ bindings: [{ ...c.bindings[0], ...v }, ...c.bindings.slice(1)] })),
]
for (const [i, item] of bad.entries())
  test('D06 D07 • rejected proposal ' + (i + 1), () =>
    assert.equal(validate(seed, 'amzn', { ...c, ...item }), null),
  )
test('D06 • missing denominator and mismatched periods', () => {
  const b = structuredClone(seed)
  b.metrics[1].value = '0'
  assert.equal(validate(b, 'amzn', c), null)
  const next = structuredClone(seed)
  next.sources[2].period = '2025-09-30'
  assert.equal(validate(next, 'amzn', c), null)
})
test('D08 • missing key, budget, malformed result and failure', async () => {
  const env = {
    EDITORIAL_MODEL: 'fixture',
    EDITORIAL_MODE: 'model',
    EDITORIAL_MAX_CALLS: '1',
    EDITORIAL_MAX_COST_USD: '0.01',
    EDITORIAL_CALL_CEILING_USD: '0.01',
  }
  assert.equal((await editor(memory(), env)(seed, 'amzn')).reason, 'disabled')
  const run = editor(memory(), env, async () => null)
  assert.equal((await run(seed, 'amzn')).reason, 'rejected')
  assert.equal((await run(seed, 'msft')).reason, 'budget')
  assert.equal(
    (
      await editor(memory(), env, async () => {
        throw Error()
      })(seed, 'amzn')
    ).reason,
    'unavailable',
  )
})
test('D01 • approved fixture decision cached once', async () => {
  let calls = 0
  const run = editor(
    memory(),
    {
      EDITORIAL_MODEL: 'fixture',
      EDITORIAL_MODE: 'model',
      EDITORIAL_MAX_CALLS: '1',
      EDITORIAL_MAX_COST_USD: '1',
      EDITORIAL_CALL_CEILING_USD: '0.01',
    },
    async () => {
      calls++
      return c
    },
  )
  assert.equal((await run(seed, 'amzn')).reason, 'validated')
  assert.equal((await run(seed, 'amzn')).reason, 'cached')
  assert.equal(calls, 1)
})
