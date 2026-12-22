import { readFile } from 'node:fs/promises'
import { seed, registry } from '../lib/contracts'
import {
  DB,
  connect,
  verify,
  load,
  publish,
  changes,
  manifest,
  digest,
  rollback,
} from '../lib/server/store'
import {
  memory,
  transport,
  filings,
  companyFacts,
  fundDocument,
  fundIndex,
  parseFund,
  replaceFund,
  parseBls,
  replaceRegional,
  blsUrl,
  Cache,
} from '../lib/server/adapters'
import { editor } from '../lib/server/editorial'
import { xml, bls } from '../data/fragments'
import { replay } from '../lib/replay'
const args = process.argv.slice(2),
  env = process.env
const mode = args[0] === '--mode' ? args[1] : args[0]
const today = new Date().toISOString().slice(0, 10)
async function run(db?: DB) {
  const live = mode === 'sync'
  const id = crypto.randomUUID()
  const [head] = db ? await db`select current_id from publication_pointer where channel='public'` : []
  const parent = head?.current_id ? await load(db!, head.current_id) : seed
  if (!parent || (live && !head?.current_id)) throw Error('seed_required')
  if (db) await db`insert into runs(id,status,previous) values(${id},'discovered',${parent.id})`
  const cache: Cache = db
    ? {
        get: async (k) => (await db`select record from worker_cache where key=${k}`)[0]?.record.data,
        put: async (k, data) => {
          await db`insert into worker_cache values(${k},${JSON.stringify({ data })}::text::jsonb) on conflict(key) do update set record=excluded.record`
        },
      }
    : memory()
  const get = transport(cache, env.SEC_USER_AGENT)
  let next = parent
  const checks: Record<string, string> = {}
  async function inspect(name: string, fn: () => Promise<unknown>) {
    let detail: unknown
    try {
      detail = await fn()
      checks[name] = 'validated'
    } catch (e) {
      checks[name] =
        e instanceof Error &&
        [
          'missing_contact',
          'retry_pending',
          'access_denied',
          'out_of_order',
          'missing_annual_rate',
        ].includes(e.message)
          ? e.message
          : 'review_required'
    }
    if (db)
      await db`insert into checks values(${id},${name},${checks[name]},${JSON.stringify(detail ?? {})}::text::jsonb)`
  }
  try {
    await inspect('seattle', async () => {
      const row = parseBls(await get(blsUrl))
      const archived = parseBls(await get(row.url))
      if (digest(archived) !== digest(row)) throw Error('archive_mismatch')
      next = replaceRegional(next, row, today)
      return row
    })
    const recent = async (cik: string) =>
      filings(JSON.parse(await get('https://data.sec.gov/submissions/CIK' + cik + '.json')), cik)
    for (const k of ['amzn', 'msft'] as const)
      await inspect(k, async () => {
        const cik = registry[k].cik
        const forms = await recent(cik)
        const current = forms.find((f) => /^10-/.test(f.form))
        if (!current) throw Error('no_filing')
        const facts = companyFacts(
          JSON.parse(await get('https://data.sec.gov/api/xbrl/companyfacts/CIK' + cik + '.json')),
          current,
        )
        // New fiscal scopes are review candidates. Segment metrics need their own approved reporting.
        return {
          facts,
          review: forms.filter((f) => f.published >= parent.cutoff).slice(0, 12),
          status: 'editorial_review',
        }
      })
    await inspect('funds', async () => {
      const candidates = (await recent('0000036405'))
        .filter((f) => f.form.startsWith('NPORT-P'))
        .sort((a, c) => c.period.localeCompare(a.period) || c.published.localeCompare(a.published))
      const found = new Set<string>()
      let staged = next
      for (const report of candidates.slice(0, 60)) {
        if (found.size === 2) break
        const index = await get(fundIndex(report.accession))
        for (const f of ['voo', 'vug'] as const) {
          if (found.has(f)) continue
          const url = fundDocument(index, report.accession, f)
          if (!url) continue
          const row = parseFund(await get(url), f)
          if (row.period !== report.period) throw Error('wrong_period')
          const old = staged.sources.find((s) => s.key === f)!
          if (
            report.form.endsWith('/A') &&
            report.accession !== old.accession &&
            env.APPROVED_AMENDMENT !== report.accession
          )
            throw Error('amendment_review')
          staged = replaceFund(staged, f, row, report.accession, report.published, today)
          found.add(f)
        }
      }
      if (found.size !== 2) throw Error('series_missing')
      next = staged
      return { series: found.size }
    })
    const affected = changes(parent, next)
    const failures = Object.values(checks).filter((v) => v !== 'validated').length
    const counts = {
      checks,
      affected,
      failed: failures,
      identical: 3 - affected.length,
      previous: parent.id,
      added: next.sources.filter((s) => !parent.sources.some((p) => p.id === s.id)).length,
    }
    if (affected.length) {
      next = structuredClone(next)
      next.adapter = 'adapters-v1'
      const propose = editor(cache, live ? env : {})
      for (const k of affected) {
        const candidate = await propose(next, k),
          e = next.events.find((v) => v.key === k)!
        e.mode = candidate.mode
        e.variant = candidate.variant
        if (db)
          await db`insert into checks values(${id},${'editor-' + k},${candidate.reason},${JSON.stringify({ model: candidate.mode === 'checked' ? env.EDITORIAL_MODEL : null })}::text::jsonb)`
      }
      next.id = 'edition-' + today + '-' + manifest(next).slice(0, 12)
    }
    verify(next)
    if (db) await db`insert into staged values(${id},${next.id},${JSON.stringify(next)}::text::jsonb)`
    const outcome = live && db ? await publish(db, next, parent.id) : 'dry-run'
    const state = failures ? 'review_required' : outcome
    if (db)
      await db`update runs set ended=now(),status=${state},counts=${JSON.stringify(counts)}::text::jsonb,edition=${next.id} where id=${id}`
    console.log({ id, outcome, state, ...counts, candidate: next.id })
    if (live && failures) process.exitCode = 2
  } catch (e) {
    if (db) await db`update runs set ended=now(),status='failed' where id=${id}`
    throw e
  }
}
async function main() {
  verify(seed)
  if (mode === 'fixture') {
    const filing = seed.sources[0]
    const fund = replaceFund(
      seed,
      'voo',
      parseFund(xml, 'voo'),
      filing.accession!,
      filing.published,
      seed.cutoff,
    )
    const revision = replaceRegional(fund, parseBls(bls), seed.cutoff)
    const repeat = replaceRegional(revision, parseBls(bls), seed.cutoff)
    const sample = { ...repeat, id: 'synthetic-fixture' }
    verify(sample)
    if (manifest(seed) !== manifest(fund) || manifest(repeat) !== manifest(revision))
      throw Error('fixture_mismatch')
    console.log({
      mode,
      affected: changes(seed, sample),
      repeated: changes(revision, repeat),
      published: false,
    })
    return
  }
  if (mode === 'verify') {
    console.log(mode, seed.id, manifest(seed), '3 stories × 3 households verified')
    return
  }
  if (mode === 'replay') {
    console.log('Synthetic correction', replay(), 'Repeat', replay('4.10'))
    return
  }
  if (!['sync', 'dry-run', 'seed', 'migrate', 'rollback'].includes(mode)) throw Error('unknown_mode')
  if (mode === 'dry-run' && !env.WORKER_DATABASE_URL) return run()
  if (
    (mode === 'sync' || mode === 'rollback') &&
    !['preview', 'production'].includes(env.SYNC_TARGET ?? '')
  )
    throw Error('target_required')
  const uri = mode === 'migrate' ? env.MIGRATION_DATABASE_URL : env.WORKER_DATABASE_URL
  if (!uri) throw Error('database_required')
  const db = connect(uri)
  try {
    if (mode === 'migrate') {
      await db.unsafe(await readFile('db/migrations/001.sql', 'utf8'))
      return
    }
    if (mode === 'seed') {
      console.log(await publish(db, seed, null))
      return
    }
    if (mode === 'rollback') {
      await rollback(db, args[1])
      return
    }
    const lock = await db.reserve()
    try {
      if (!(await lock`select pg_try_advisory_lock(8269817) as ok`)[0].ok) throw Error('busy')
      await run(db)
    } finally {
      await lock`select pg_advisory_unlock(8269817)`
      lock.release()
    }
  } finally {
    await db.end()
  }
}
main().catch((e) => {
  console.error(
    'Worker stopped',
    e instanceof Error && /^[a-z_]+$/.test(e.message) ? e.message : 'validation_or_storage_error',
  )
  process.exitCode = 1
})
