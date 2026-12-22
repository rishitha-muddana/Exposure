import { load } from 'cheerio'
import { SaxesParser } from 'saxes'
import { z } from 'zod'
import { Bundle, registry, Source, Issuer, Weight, source } from '../contracts'
import { D, resolve, check } from '../engine'
import { digest } from './store'
const day = z.iso.date()
const iso = (text: string) => day.parse(new Date(text + ' UTC').toISOString().slice(0, 10))
const months = 'Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec'
const pattern = new RegExp('(' + months + ')[a-z.]*\\s*(\\d{4})', 'ig')
function text(s: string) {
  return s.replace(/\s+/g, ' ').trim()
}
const endOf = (m: RegExpMatchArray) =>
  new Date(
    Date.UTC(
      +m[2],
      months.split('|').indexOf(m[1].slice(0, 1).toUpperCase() + m[1].slice(1).toLowerCase()) + 1,
      0,
    ),
  )
    .toISOString()
    .slice(0, 10)
export const blsUrl = 'https://www.bls.gov/regions/west/news-release/ConsumerPriceIndex_Seattle.htm'
export const secRoot = 'https://www.sec.gov/Archives/edgar/data/36405/'
export const fundIndex = (accession: string) =>
  secRoot +
  accession.replaceAll('-', '') +
  '/' +
  accession +
  '-index.' +
  (accession === '0000036405-26-000063' ? 'html' : 'htm')
export const allowed = [
  {
    path: /^https:\/\/data\.sec\.gov\/submissions\/CIK(?:0001018724|0000789019|0000036405)\.json$/,
    kind: 'filings',
    max: 4000000,
  },
  {
    path: /^https:\/\/data\.sec\.gov\/api\/xbrl\/companyfacts\/CIK(?:0001018724|0000789019)\.json$/,
    kind: 'facts',
    max: 40000000,
  },
  {
    path: /^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/36405\/\d{18}\/(?:\d{10}-\d{2}-\d{6}-index\.html?|primary_doc\.xml)$/,
    kind: 'fund',
    max: 12000000,
  },
  {
    path: /^https:\/\/www\.bls\.gov\/regions\/west\/news-release\/(?:ConsumerPriceIndex_Seattle|\d{4}\/consumerpriceindex_seattle_\d{8})\.htm$/,
    kind: 'regional',
    max: 2000000,
  },
].map((a) => ({ ...a, version: 'v1', frequency: 'daily', retries: 3 }))
export type Cache = {
  get: (key: string) => Promise<string | undefined>
  put: (key: string, value: string) => Promise<void>
}
export function memory(): Cache {
  const map = new Map()
  return {
    get: async (k) => map.get(k),
    put: async (k, v) => {
      map.set(k, v)
    },
  }
}
const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
export function transport(cache: Cache, contact?: string, send = fetch, sleep = delay) {
  let last = 0
  return async (url: string) => {
    const rule = allowed.find((a) => a.path.test(url))
    if (!rule) throw Error('scope_denied')
    const sec = rule.kind !== 'regional'
    if (sec && !contact?.match(/\S+@\S+\.\S+/)) throw Error('missing_contact')
    const previous = JSON.parse((await cache.get(url)) ?? '{}')
    const deadline = Date.now() + 60000
    for (let n = 0; n <= rule.retries; n++) {
      if (sec) {
        await sleep(Math.max(0, last + 510 - Date.now()))
        last = Date.now()
      }
      if (deadline <= Date.now()) break
      const headers: Record<string, string> = {
        'user-agent': sec ? contact! : 'Exposure regional price reader',
      }
      if (previous.etag) headers['If-None-Match'] = previous.etag
      if (previous.modified) headers['If-Modified-Since'] = previous.modified
      let r: Response
      try {
        r = await send(url, {
          headers,
          signal: AbortSignal.timeout(Math.max(1, Math.min(15000, deadline - Date.now()))),
          redirect: 'error',
        })
      } catch {
        await sleep(500 * 2 ** n)
        continue
      }
      if (r.status === 304 && previous.body) return previous.body as string
      if (r.status === 429 || r.status >= 500) {
        const retry = r.headers.get('retry-after')
        const wait = retry
          ? /^\d+$/.test(retry)
            ? +retry * 1000
            : Date.parse(retry) - Date.now()
          : 1000 * 2 ** n
        await r.body?.cancel()
        if (!Number.isFinite(wait) || wait > 15000 || n === rule.retries) throw Error('retry_pending')
        await sleep(Math.max(500, wait) + Math.random() * 250)
        continue
      }
      if (!r.ok || !r.body) throw Error('access_denied')
      const reader = r.body.getReader(),
        parts: Uint8Array[] = []
      let size = 0
      while (true) {
        const chunk = await reader.read()
        if (chunk.done) break
        if ((size += chunk.value.length) > rule.max) {
          await reader.cancel()
          throw Error('body_limit')
        }
        parts.push(chunk.value)
      }
      const body = Buffer.concat(parts).toString('utf8')
      await cache.put(
        url,
        JSON.stringify({
          body,
          etag: r.headers.get('etag'),
          modified: r.headers.get('last-modified'),
          digest: digest(body),
        }),
      )
      return body
    }
    throw Error('retry_pending')
  }
}
export function parseBls(html: string) {
  const $ = load(html)
  $('script,style,sup').remove()
  $('br').replaceWith(' ')
  const table = $('table').filter((_, t) =>
    /Table 1\b.*Seattle.Tacoma.Bellevue.*CPI-U.*not seasonally adjusted/i.test(
      text($(t).find('caption').text()),
    ),
  )
  if (table.length !== 1) throw Error('review_required')
  const end = text(table.find('caption').text()).matchAll(pattern).next().value
  const rows = table.find('tr')
  const headers = text(table.find('thead').text())
  const monthsInTable = [...headers.matchAll(pattern)].map(endOf)
  const target = rows.filter((_, tr) => text($(tr).children().first().text()) === 'Food at home')
  const publishedMatch = text($('body').text()).match(
    /(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s+\d{4}/i,
  )
  if (
    !end ||
    !publishedMatch ||
    target.length !== 1 ||
    !headers.includes('Percent change from') ||
    monthsInTable.length !== 6
  )
    throw Error('review_required')
  const period = endOf(end),
    start = monthsInTable[3]
  if (
    monthsInTable[2] !== period ||
    start.slice(0, 7) !== String(+period.slice(0, 4) - 1) + period.slice(4, 7)
  )
    throw Error('wrong_column')
  const cells = target
    .children('td')
    .toArray()
    .map((el) => text($(el).text()))
  const value = cells.at(-3)?.replace('−', '-')
  if (value === '-' || value === '—') throw Error('missing_annual_rate')
  if (cells.length < 6 || !value || !/^[-+]?\d{1,2}\.\d$/.test(value)) throw Error('review_required')
  const published = iso(publishedMatch[0]),
    stamp = published.replaceAll('-', '')
  const url =
    'https://www.bls.gov/regions/west/news-release/' +
    published.slice(0, 4) +
    '/consumerpriceindex_seattle_' +
    stamp +
    '.htm'
  return { value: new D(value).toString(), period, published, start, url }
}
export function parseFund(xml: string, fund: Weight['fund']) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error('unsafe_xml')
  const p = new SaxesParser({ xmlns: true })
  const stack: string[] = [],
    found: Partial<Record<Issuer, string>> = {}
  let series = '',
    period = '',
    ns = '',
    field = '',
    row: Record<string, string> | undefined
  p.on('opentag', (tag) => {
    if (stack.length === 0) {
      ns = tag.uri
      if (tag.local !== 'edgarSubmission' || !ns.includes('nport')) throw Error('unexpected_xml')
    }
    if (tag.uri !== ns && ['invstOrSec', 'seriesId', 'pctVal', 'isin', 'repPdDate'].includes(tag.local))
      throw Error('foreign_namespace')
    stack.push(tag.local)
    field = ''
    if (tag.local === 'invstOrSec') row = {}
    if (row && tag.local === 'isin') row.isin = tag.attributes.value?.value
  })
  p.on('text', (s) => {
    field += s
  })
  p.on('closetag', (tag) => {
    const v = field.trim()
    if (stack.includes('genInfo')) {
      if (tag.local === 'seriesId') series = v
      if (tag.local === 'repPdDate') period = v
    }
    if (row && ['name', 'pctVal', 'payoffProfile', 'assetCat', 'curCd', 'units'].includes(tag.local))
      row[tag.local] = v
    if (row && tag.local === 'invstOrSec') {
      const k = resolve(row.name)
      const byId = (['amzn', 'msft'] as const).find((key) => registry[key].isin === row?.isin)
      if (k || byId) {
        if (
          !k ||
          k !== byId ||
          found[k] ||
          row.payoffProfile !== 'Long' ||
          row.assetCat !== 'EC' ||
          row.curCd !== 'USD' ||
          row.units !== 'NS' ||
          !/^\d+(\.\d{1,18})?$/.test(row.pctVal) ||
          !new D(row.pctVal).gt(0) ||
          new D(row.pctVal).gt(100)
        )
          throw Error('holding_review')
        found[k] = row.pctVal
      }
      row = undefined
    }
    stack.pop()
    field = ''
  })
  p.write(xml).close()
  if (series !== registry[fund].series || !found.amzn || !found.msft) throw Error('series_review')
  return { period: day.parse(period), values: { amzn: found.amzn, msft: found.msft } }
}
export function fundDocument(index: string, accession: string, f: Weight['fund']) {
  const $ = load(index)
  const body = text($('body').text())
  if (
    !body.includes(registry[f].series) ||
    !body.includes(registry[f].shareClass) ||
    !body.includes(accession)
  )
    return
  const direct = secRoot + accession.replaceAll('-', '') + '/primary_doc.xml'
  if (
    !$('a[href]')
      .toArray()
      .some((el) => {
        try {
          return new URL($(el).attr('href')!, secRoot).href === direct
        } catch {
          return false
        }
      })
  )
    throw Error('xml_link_required')
  return direct
}
export function filings(input: unknown, cik: string) {
  const col = z.array(z.string())
  const data = z
    .object({
      cik: z.string(),
      filings: z.object({
        recent: z.object({
          accessionNumber: col,
          form: col,
          filingDate: col,
          reportDate: col,
          primaryDocument: col,
          acceptanceDateTime: col,
          items: col,
        }),
      }),
    })
    .parse(input)
  const a = data.filings.recent
  if (data.cik.padStart(10, '0') !== cik || Object.values(a).some((q) => q.length !== a.form.length))
    throw Error('submission_review')
  return a.form.flatMap((form, i) => {
    if (!/^(10-K|10-Q|NPORT-P)(\/A)?$/.test(form) && !(form === '8-K' && /\b2\.02\b/.test(a.items[i])))
      return []
    const accession = a.accessionNumber[i]
    if (!/^\d{10}-\d{2}-\d{6}$/.test(accession)) throw Error('invalid_accession')
    return [
      {
        form,
        accession,
        published: day.parse(a.filingDate[i]),
        period: a.reportDate[i],
        accepted: a.acceptanceDateTime[i],
        document: a.primaryDocument[i],
        cik,
      },
    ]
  })
}
export function companyFacts(input: unknown, filing: ReturnType<typeof filings>[number]) {
  const rows = z.array(
    z.object({
      accn: z.string(),
      start: z.string().optional(),
      end: z.string(),
      val: z.number(),
      form: z.string(),
      frame: z.string().optional(),
    }),
  )
  const d = z
    .object({
      cik: z.coerce.string(),
      facts: z.object({ 'us-gaap': z.record(z.string(), z.unknown()) }),
    })
    .parse(input)
  if (d.cik.padStart(10, '0') !== filing.cik) throw Error('cik_review')
  function candidates(tags: string[]) {
    return tags.flatMap((tag) => {
      const fact = z.object({ units: z.object({ USD: rows }) }).safeParse(d.facts['us-gaap'][tag])
      return fact.success
        ? fact.data.units.USD.filter((v) => {
            if (
              !v.start ||
              v.end !== filing.period ||
              v.accn !== filing.accession ||
              v.form !== filing.form ||
              !Number.isSafeInteger(v.val)
            )
              return false
            const days = (Date.parse(v.end) - Date.parse(v.start)) / 86400000
            return filing.form.startsWith('10-K') ? days >= 360 && days <= 370 : days >= 85 && days <= 96
          })
        : []
    })
  }
  const sales = candidates(['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues']),
    income = candidates(['OperatingIncomeLoss'])
  if (
    !sales.length ||
    !income.length ||
    new Set(sales.map((r) => r.val)).size !== 1 ||
    new Set(income.map((r) => r.val)).size !== 1 ||
    sales[0].start !== income[0].start
  )
    throw Error('metrics_review')
  return {
    sales: String(sales[0].val),
    income: String(income[0].val),
    unit: 'USD',
    period: filing.period,
    start: sales[0].start,
    frame: sales[0].frame,
    accession: filing.accession,
  }
}
export function replaceFund(
  previous: Bundle,
  f: Weight['fund'],
  parsed: ReturnType<typeof parseFund>,
  accession: string,
  published: string,
  today: string,
) {
  const b = structuredClone(previous),
    old = b.sources.find((s) => s.key === f)!
  if (parsed.period < old.period || published < old.published || published > today)
    throw Error('out_of_order')
  const same = parsed.period === old.period
  if (
    same &&
    b.weights.filter((w) => w.fund === f).every((w) => new D(w.pct).eq(parsed.values[w.issuer]))
  )
    return previous
  if (same && accession === old.accession) throw Error('unreviewed_revision')
  const revision = digest({ parsed, accession }),
    id = f + '-' + revision.slice(0, 16)
  const record: Source = {
    ...old,
    id,
    accession,
    revision,
    published,
    period: parsed.period,
    retrieved: today,
    url: secRoot + accession.replaceAll('-', '') + '/primary_doc.xml',
    origin: 'adapter',
    supersedes: same ? old.id : undefined,
  }
  b.sources = b.sources.map((s) => (s.id === old.id ? record : s))
  b.weights = b.weights.map((w) =>
    w.fund === f ? { ...w, id: id + '-' + w.issuer, pct: parsed.values[w.issuer], source: id } : w,
  )
  return check({ ...b, cutoff: today, prepared: today })
}
export function replaceRegional(previous: Bundle, row: ReturnType<typeof parseBls>, today: string) {
  const b = structuredClone(previous),
    event = b.events.find((e) => e.key === 'sea')!,
    old = source(b, event.source),
    metric = b.metrics.find((m) => m.id === 'food')!
  if (row.period < old.period || row.published > today) throw Error('out_of_order')
  if (row.period === old.period) {
    if (row.value !== metric.value) throw Error('review_required')
    return previous
  }
  const revision = digest(row),
    id = 'sea-' + revision.slice(0, 16)
  Object.assign(old, {
    id,
    revision,
    period: row.period,
    published: row.published,
    url: row.url,
    origin: 'adapter',
    locator: 'Table 1 · Food at home, percent change from ' + row.start,
    retrieved: today,
  })
  Object.assign(metric, { value: row.value, start: row.start, source: id })
  event.source = id
  event.id = 'seattle-groceries-' + row.period.slice(0, 7)
  return check({ ...b, cutoff: today, prepared: today })
}
