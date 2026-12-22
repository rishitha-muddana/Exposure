import test from 'node:test'
import assert from 'node:assert/strict'
import { seed, samples } from '../lib/contracts'
import {
  parseFund,
  transport,
  memory,
  fundIndex,
  filings,
  parseBls,
  replaceFund,
  replaceRegional,
  companyFacts,
} from '../lib/server/adapters'
import { manifest, example, verify, changes, ages } from '../lib/server/store'
import { replay } from '../lib/replay'
import { decode } from '../lib/story'
import { price } from '../lib/engine'
import { xml, bls } from '../data/fragments'
test('D01 • identical ingestion', () => {
  verify(seed)
  const parsed = parseFund(xml, 'voo')
  assert.equal(
    manifest(
      replaceFund(
        seed,
        'voo',
        parsed,
        seed.sources[0].accession!,
        seed.sources[0].published,
        '2026-03-02',
      ),
    ),
    manifest(seed),
  )
})
test('D02 U12 • selective update and correction', () => {
  const copy = structuredClone(seed)
  copy.weights[0].pct = '4'
  assert.deepEqual(changes(seed, copy), ['amzn'])
  assert.deepEqual(example(seed, samples.maya, 'msft'), example(copy, samples.maya, 'msft'))
  assert.equal(replay().after.toString(), '410')
  assert.equal(replay().before.toString(), '400')
  assert.equal(replay('4.10').changed, 0)
  const updated = replaceRegional(seed, parseBls(bls), '2026-03-02')
  assert.deepEqual(changes(seed, updated), ['sea'])
  assert.deepEqual(price(seed, samples.maya, 'amzn'), price(updated, samples.maya, 'amzn'))
})
test('D04 D07 • XML rejects entity payloads, incorrect scope and damaged structure', () => {
  for (const invalid of [
    xml.slice(0, -12),
    xml.replace('Long', 'Short'),
    xml.replace('USD', 'EUR'),
    xml.replace('EC', 'DB'),
    '<!DOCTYPE x>' + xml,
  ])
    assert.throws(() => parseFund(invalid, 'voo'))
  for (const invalid of [
    bls.replace('Food at home', 'Food'),
    bls.replace('2.2', '-'),
    bls.replace('Jan. 2025', 'Sep. 2025'),
  ])
    assert.throws(() => parseBls(invalid))
  assert(ages(seed, Date.parse('2026-12-20')).find((v) => v.id === 'voo-2512')!.days > 180)
})
test('D04 • filing identity, parallel arrays and fiscal period', () => {
  const recent = {
    form: ['10-Q'],
    items: [''],
    filingDate: ['2026-01-28'],
    reportDate: ['2025-12-31'],
    primaryDocument: ['m.htm'],
    acceptanceDateTime: ['2026-01-28T09:00:00Z'],
    accessionNumber: ['0000789019-26-000001'],
  }
  const input = { cik: '0000789019', filings: { recent } }
  const [f] = filings(input, input.cik)
  const fact = {
    units: { USD: [{ form: '10-Q', start: '2025-10-01', end: f.period, accn: f.accession, val: 400 }] },
  }
  const facts = { cik: input.cik, facts: { 'us-gaap': { Revenues: fact, OperatingIncomeLoss: fact } } }
  assert.equal(companyFacts(facts, f).sales, '400')
  fact.units.USD[0].start = '2025-07-01'
  assert.throws(() => companyFacts(facts, f))
  recent.items = []
  assert.throws(() => filings(input, input.cik))
})
test('D04 D07 • bounded retries and source scope', async () => {
  const url = fundIndex('0000036405-26-000063')
  const cache = memory()
  await assert.rejects(transport(cache)(url), /missing_contact/)
  await assert.rejects(transport(cache)('https://example.org'), /scope_denied/)
  for (const result of ['timeout', 'rate']) {
    let count = 0
    const get = transport(
      cache,
      'Test contact@example.org',
      async () => {
        count++
        if (result === 'timeout') throw Error('timeout')
        return new Response(null, { status: 429 })
      },
      async () => {},
    )
    await assert.rejects(get(url))
    assert.equal(count, 4)
  }
})
test('U05 • strict shared URL constraints', () => {
  assert(decode({ profile: 'maya', chapter: 'hypothesis', shock: '-2000', compare: 'jordan' }, 'amzn'))
  for (const q of [
    { profile: 'local' },
    { compare: 'maya' },
    { salary: '1' },
    { shock: '5001' },
    { shock: ['1', '2'] },
    { chapter: 'other' },
  ])
    assert.equal(decode(q, 'amzn'), null)
  assert.equal(decode({ shock: '-2000' }, 'sea'), null)
})
