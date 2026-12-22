import assert from 'node:assert/strict'
import test from 'node:test'
import { blank, calculate, example, stockIds, pct } from '../lib/dashboard'
import { storyFor } from '../lib/stories'
import { fit, features, predict, minSessions, type EventRow } from '../lib/outlook-model'
import { outlook, impact, observed, validation } from '../lib/outlook'
import { feeds, parsePress } from '../lib/server/press'
import matrix from '../data/outlook.json'

test('all eight lead articles have auditable estimates from distinct sessions of that stock', () => {
  for (const id of stockIds) {
    const story = storyFor(id)
    const { estimate: e, count } = outlook(id, story.title)
    assert.ok(story.angle && story.art && e)
    assert.ok(count >= minSessions && count <= 30)
    assert.equal(new Set(e.outcomes.map((o) => o.date)).size, count)
    const labels = new Map(matrix.rows[id].map((r) => [r[0] as number, r[1] as number]))
    for (const o of e.outcomes) {
      assert.ok(o.date < story.date)
      assert.ok(o.match.length > 0)
      assert.equal(o.move, labels.get(+o.date.replaceAll('-', ''))! / 100)
    }
    assert.ok(Math.abs(e.mean - e.outcomes.reduce((s, o) => s + o.move, 0) / count) <= 0.00501)
    assert.ok(e.low <= e.high)
    assert.equal(e.up, e.outcomes.filter((r) => r.move > 0).length)
  }
})
test('headline content changes the estimate while direct shares and both funds change only the dollars', () => {
  const title = storyFor('amzn').title
  const e = outlook('amzn', title).estimate!
  assert.equal(e.mean, 0.44)
  assert.deepEqual([e.low, e.high, e.up], [-0.75, 1.77, 17])
  assert.ok(e.signals.some((s) => s.name === 'streaming'))
  assert.notEqual(outlook('amzn', 'Amazon AWS cloud partnership expands').estimate!.mean, e.mean)
  assert.equal(outlook('amzn', 'Publisher update').estimate, null)
  const amzn = (values: typeof example) => calculate(values).stocks.find((s) => s.id === 'amzn')!
  assert.equal(impact(amzn(example), e.mean).toFixed(2), '29.63')
  assert.equal(impact(amzn({ ...example, amzn: '0' }), e.mean).toFixed(2), '12.03')
  assert.equal(impact(amzn(blank), e.mean).toFixed(2), '0.00')
  assert.equal(impact(amzn({ ...blank, amzn: '10000' }), e.low).toFixed(2), '-75.00')
})
test('several reports on the same date count once, sparse and unrelated evidence do not trigger an estimate', () => {
  const tags = features('streaming')
  const sample: EventRow[] = Array.from({ length: minSessions }, (_, i) => [20190101 + i, i * 100, tags])
  const model = fit({
    amzn: [...sample, ...sample],
    msft: [],
    aapl: [],
    nvda: [],
    tsla: [],
    avgo: [],
    meta: [],
    nflx: [],
  })
  const query = () => predict(model, 'amzn', 'Amazon TV')
  assert.equal(query().count, minSessions)
  assert.equal(query().estimate?.mean, 5.5)
  model.rows.amzn = model.rows.amzn.slice(1, minSessions)
  assert.equal(query().estimate, null)
  assert.equal(predict(model, 'amzn', 'export controls').count, 0)
  assert.equal(predict(model, 'aapl', 'streaming').count, 0)
})
test('recorded close comparisons are strictly after publication, bounded by the snapshot', () => {
  const move = observed('amzn', '2026-12-17')!
  assert.equal(move.date, '2026-12-18')
  assert.equal(pct(move.move, 2), '+1.91%')
  assert.equal(observed('msft', '2026-12-12')?.date, '2026-12-14')
  assert.equal(observed('avgo', '2026-12-09'), null)
  assert.equal(observed('nvda', '2026-12-20'), null)
  assert.equal(observed('meta', '2026-12-18'), null)
})
test('the model scorecard discloses the time split, missed cases and baselines', () => {
  assert.ok(validation.first < validation.split && validation.split < validation.last)
  assert.ok(validation.n < validation.tested)
  assert.equal(validation.accuracy, '51.6%')
  assert.equal(validation.baseline, '54.9%')
  assert.equal(validation.hits, 457)
  assert.equal(validation.n, 885)
  assert.equal(validation.tested, 1533)
})
test('the publisher list covers all eight stocks and rejects unrelated links or promotion', () => {
  assert.deepEqual(new Set(feeds.map((f) => f[0])), new Set([...stockIds, null]))
  const now = Date.parse('2026-12-20T00:00Z')
  const feed = (title: string, origin: string) =>
    '<rss><channel><item><pubDate>Fri, 18 Dec 2026 17:03:08 GMT</pubDate><link>' +
    origin +
    '/news/story</link><title>' +
    title +
    '</title></item></channel></rss>'
  const origin = 'https://www.aboutamazon.com'
  assert.equal(parsePress(feed('Amazon expands cloud capacity', origin), feeds[5], now)[0].stock, 'amzn')
  assert.equal(parsePress(feed('Shop deals on TVs', origin), feeds[5], now).length, 0)
  assert.equal(parsePress(feed('AWS expands', 'https://example.com'), feeds[5], now).length, 0)
  assert.equal(
    parsePress(feed('Google reports revenue', 'https://techcrunch.com'), feeds[6], now).length,
    0,
  )
  assert.equal(
    parsePress(feed('Tesla reports revenue', 'https://techcrunch.com'), feeds[6], now)[0].stock,
    'tsla',
  )
})
