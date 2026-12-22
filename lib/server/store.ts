import postgres from 'postgres'
import { createHash } from 'node:crypto'
import {
  Bundle,
  Key,
  Profile,
  Sample,
  samples,
  sampleIds,
  source,
  registry,
  symbols,
  seed,
} from '../contracts'
import { check, assess } from '../engine'
import { captions, headline, stages } from '../story'
import { Status } from '../status'
export type DB = postgres.Sql
export function connect(url: string) {
  return postgres(url, {
    max: 2,
    idle_timeout: 10,
    connect_timeout: 4,
    prepare: false,
    onnotice: () => {},
    connection: { statement_timeout: 8000 },
  })
}
export function digest(v: unknown): string {
  return createHash('sha256')
    .update(
      JSON.stringify(v, (_, x) =>
        x && typeof x === 'object' && !Array.isArray(x)
          ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b)))
          : x,
      ),
    )
    .digest('hex')
}
export function manifest(b: Bundle) {
  return digest({
    ...b,
    id: undefined,
    prepared: undefined,
    cutoff: undefined,
    sources: b.sources.map((s) => ({ ...s, retrieved: undefined })),
    samples,
    registry,
  })
}
export function example(b: Bundle, p: Profile, k: Key) {
  const r = assess(b, p, k)
  return {
    editionId: b.id,
    eventId: b.events.find((v) => v.key === k)!.id,
    sampleId: p.id,
    currency: 'USD',
    engineVersion: b.version,
    calculation: r,
    captions: captions(b, p, r),
    ...(r.kind === 'stock'
      ? {
          knownExposureUsd: r.unknown ? null : r.total.toString(),
          portfolioCents: r.portfolio.mul(100).toFixed(),
          displayExposureCents: r.unknown ? null : r.total.mul(100).toFixed(0),
          displayRoundingAdjustmentCents: r.adjustment.mul(100).toFixed(0),
          supportingWeightIds: r.rows.flatMap((v) => (v.observation ? [v.observation.id] : [])),
          coverage: 'selected_issuers_only',
        }
      : {}),
  }
}
export function verify(b: Bundle) {
  check(b)
  for (const e of b.events)
    for (const p of Object.values(samples)) {
      const x = example(b, p, e.key)
      if (x.captions.length !== stages(e.key).length || /undefined|NaN|Infinity/.test(JSON.stringify(x)))
        throw Error('Unbound story')
      const r = x.calculation
      if (r.kind === 'stock' && (r.total.gt(r.portfolio) || !r.direct.add(r.indirect).eq(r.total)))
        throw Error('Failed reconciliation')
    }
  if (
    b.id === seed.id &&
    (manifest(b) !== manifest(seed) ||
      example(b, samples.maya, 'amzn').displayExposureCents !== '413488')
  )
    throw Error('Pinned edition mismatch')
}
export function dependencies(b: Bundle, k: Key) {
  const e = b.events.find((e) => e.key === k)!
  const facts = b.metrics.filter((m) => e.metrics.includes(m.id)),
    weights = b.weights.filter((w) => w.issuer === k)
  return {
    e,
    facts,
    weights,
    sourceIds: [...new Set([e.source, ...facts.map((m) => m.source), ...weights.map((w) => w.source)])],
  }
}
export function changes(old: Bundle, next: Bundle) {
  return next.events
    .filter((e) => digest(dependencies(old, e.key)) !== digest(dependencies(next, e.key)))
    .map((e) => e.key)
}
export async function load(db: DB, id: string): Promise<Bundle | undefined> {
  const [r] = await db`select bundle from editions where id=${id}`
  return r ? check(r.bundle) : undefined
}
export async function publish(db: DB, b: Bundle, expected: string | null) {
  verify(b)
  const hash = manifest(b)
  return db.begin(async (sql) => {
    const [pointer] =
      await sql`select current_id from publication_pointer where channel='public' for update`
    const [existing] = await sql`select id from editions where digest=${hash}`
    if (existing) return 'unchanged'
    if (pointer.current_id !== expected) return 'conflict'
    const parent = expected
      ? ((await sql`select bundle from editions where id=${expected}`)[0].bundle as Bundle)
      : null
    if (parent && parent.cutoff > b.cutoff) throw Error('Older candidate')
    const changed = parent ? changes(parent, b) : b.events.map((e) => e.key)
    await sql`insert into editions(id,cutoff,engine,digest,parent,bundle) values(${b.id},${b.cutoff},${b.version},${hash},${expected},${JSON.stringify(b)}::text::jsonb)`
    async function member(kind: string, id: string) {
      await sql`insert into edition_members values(${b.id},${kind},${id}) on conflict do nothing`
    }
    async function edge(from: string, to: string) {
      await sql`insert into dependencies values(${from},${to},${b.id}) on conflict do nothing`
    }
    for (const k of ['amzn', 'msft', 'voo', 'vug', 'sea'] as const) {
      const f = k === 'voo' || k === 'vug' ? registry[k] : null,
        issuer = k === 'amzn' || k === 'msft' ? registry[k] : null
      const id = f?.series ?? k
      await sql`insert into entities values(${id},${f ? 'fund' : issuer ? 'issuer' : 'metro'},${issuer?.name ?? symbols[k]},${issuer?.cik ?? null}) on conflict do nothing`
      if (issuer)
        await sql`insert into instruments(id,entity,kind,isin) values(${issuer.isin},${k},'common',${issuer.isin}) on conflict do nothing`
      if (f)
        await sql`insert into fund_classes(series,class,ticker) values(${id},${f.shareClass},${k.toUpperCase()}) on conflict do nothing`
      await sql`insert into aliases(entity,kind,alias,evidence) values(${id},'registry',${symbols[k]},${b.id}) on conflict do nothing`
    }
    for (const s of b.sources) {
      const d = digest(s)
      await sql`insert into source_revisions values(${s.id},${s.publisher},${s.key},${s.accession ?? null},${s.url},${s.published},${s.period},${s.retrieved ?? null},${d},${b.adapter},${JSON.stringify(s)}::text::jsonb) on conflict do nothing`
      if (!(await sql`select id from source_revisions where id=${s.id} and digest=${d}`).length)
        throw Error('Revision collision')
      await sql`insert into evidence values(${s.id},${s.id},${s.locator},null,'validated',${s.origin}) on conflict do nothing`
      await member('source', s.id)
    }
    for (const w of b.weights) {
      await sql`insert into fund_weights values(${w.id},${registry[w.fund].series},${w.issuer},${w.instrument},${w.id},${w.pct},${source(b, w.source).period},${w.scope},${w.source}) on conflict do nothing`
      await member('weight', w.id)
      await edge(w.source, w.id)
    }
    for (const m of b.metrics) {
      const entity = b.events.find((e) => e.metrics.includes(m.id))!.key,
        id = m.source + '-' + m.id
      await sql`insert into reported_metrics values(${id},${entity},${m.id},${m.value},${m.unit},${m.start},${source(b, m.source).period},${m.source}) on conflict do nothing`
      await member('metric', id)
      await edge(m.source, id)
    }
    for (const e of b.events) {
      const dep = dependencies(b, e.key),
        id = e.id + '-' + digest(dep).slice(0, 16)
      await sql`insert into events values(${id},${e.id},${e.key},${e.key === 'sea' ? 'regional_prices' : 'issuer_results'},${source(b, e.source).published},${headline(b, e.key)},true) on conflict do nothing`
      await sql`insert into story_versions values(${id},${id},${JSON.stringify(e.metrics)}::text::jsonb,${JSON.stringify(stages(e.key))}::text::jsonb,${e.mode},'verified',${b.editorial}) on conflict do nothing`
      await member('story', id)
      await edge(e.source, id)
      await edge(id, 'media:' + e.id)
      for (const w of dep.weights) await edge(w.id, id)
      for (const m of dep.facts) await edge(m.source + '-' + m.id, id)
      if (parent && !changed.includes(e.key))
        await sql`insert into public_results select ${b.id},event,sample,jsonb_set(result,'{editionId}',to_jsonb(${b.id}::text)) from public_results where edition=${parent.id} and event=${e.id}`
      for (const name of sampleIds) {
        await member('sample', name)
        await edge(id, 'result:' + name + ':' + e.id)
        if (changed.includes(e.key))
          await sql`insert into public_results values(${b.id},${e.id},${name},${JSON.stringify(example(b, samples[name], e.key))}::text::jsonb)`
      }
    }
    if (
      parent &&
      b.sources.some((s) => s.supersedes && parent.sources.some((o) => o.id === s.supersedes))
    )
      await sql`insert into publication_notices values(${parent.id},'Corrected','A revised filing is available.',${b.id}) on conflict do nothing`
    await sql`update publication_pointer set current_id=${b.id},version=version+1 where channel='public'`
    return 'published'
  })
}
export async function rollback(db: DB, id: string) {
  return db.begin(async (sql) => {
    const [r] =
      await sql`select e.parent from publication_pointer p join editions e on p.current_id=e.id where p.channel='public' and e.id=${id} for update`
    if (!r?.parent) throw Error('No previous edition')
    await sql`insert into publication_notices values(${id},'Withdrawn','This edition was withdrawn after review.',${r.parent}) on conflict(id) do update set state='Withdrawn',replacement=excluded.replacement,reason=excluded.reason`
    await sql`delete from publication_notices where id=${r.parent} and replacement=${id}`
    await sql`update publication_pointer set current_id=${r.parent},version=version+1 where channel='public'`
  })
}
let pool: DB | undefined
function web() {
  if (process.env.DATA_MODE === 'postgres' && process.env.DATABASE_URL)
    return (pool ??= connect(process.env.DATABASE_URL))
}
export async function edition(id: string) {
  if (id === seed.id) return seed
  const db = web()
  if (db) return load(db, id)
}
export async function revision(id: string) {
  if (source(seed, id)) return seed
  const db = web()
  if (!db) return
  const [r] =
    await db`select bundle from editions join edition_members on edition=id where kind='source' and member=${id} order by built limit 1`
  if (r) return check(r.bundle)
}
export function ages(b: Bundle, now = Date.now()) {
  return b.sources.map((s) => {
    const days = Math.floor((now - Date.parse(s.period)) / 86400000)
    return { id: s.id, days, old: s.kind === 'N-PORT' ? days > 180 : s.kind === 'CPI-U' && days > 120 }
  })
}
export async function status(): Promise<Status> {
  const base: Status = {
    latest: seed.id,
    cutoff: seed.cutoff,
    editions: [{ id: seed.id, cutoff: seed.cutoff }],
    mode: 'packaged',
    checked: null,
    notices: [],
    fallback: process.env.DATA_MODE === 'postgres',
    stale: false,
    ages: ages(seed),
  }
  try {
    const db = web()
    if (!db) return base
    const [r] =
      await db`select bundle,(select max(ended) from runs where status in ('published','unchanged')) as checked from editions join publication_pointer on id=current_id where channel='public'`
    if (!r) return base
    const b = check(r.bundle)
    const editions = await db<
      { id: string; cutoff: string }[]
    >`select id,cutoff::text from editions order by built desc`
    const notices = await db<
      Status['notices']
    >`select id,state,reason,replacement from publication_notices`
    return {
      mode: 'postgres',
      latest: b.id,
      cutoff: b.cutoff,
      checked: r.checked?.toISOString() ?? null,
      fallback: false,
      stale: !r.checked || Date.now() - r.checked.getTime() > 172800000,
      editions,
      notices,
      ages: ages(b),
    }
  } catch {
    return base
  }
}
export const isSample = (value: string): value is Sample => sampleIds.some((s) => s === value)
