import { status, edition, revision, example, isSample, digest, dependencies } from '@/lib/server/store'
import { id, registry, samples, sampleIds, source } from '@/lib/contracts'
import {
  companies,
  regions,
  sessions,
  quotes,
  categories,
  funds,
  example as balances,
} from '@/lib/dashboard'
import { stages, headline } from '@/lib/story'
export const dynamic = 'force-dynamic'
const requests = new Map<string, { until: number; n: number }>()
function tooMany(req: Request) {
  const key = process.env.VERCEL
    ? (req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'unknown')
    : 'local'
  const now = Date.now()
  if (requests.size > 5000) requests.clear()
  const prev = requests.get(key)
  if (!prev || prev.until <= now) {
    requests.set(key, { until: now + 60000, n: 1 })
    return false
  }
  return ++prev.n > 300
}
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const fail = (status: number, code: string, message: string) =>
    Response.json(
      { code, message, retryable: status >= 429, reference: crypto.randomUUID() },
      { status, headers: { 'Cache-Control': 'no-store' } },
    )
  const send = (data: unknown, immutable = true) => {
    const etag = '"' + digest(data) + '"'
    const headers = {
      'Cache-Control': immutable
        ? 'public, max-age=31536000, immutable'
        : 'public, max-age=0, s-maxage=60, must-revalidate',
      ETag: etag,
    }
    return req.headers.get('if-none-match') === etag
      ? new Response(null, { status: 304, headers })
      : Response.json(data, { headers })
  }
  if (tooMany(req)) return fail(429, 'rate_limit', 'Please retry in a minute.')
  const { path } = await params
  if (new URL(req.url).search || path.some((s) => !id.safeParse(s).success))
    return fail(400, 'invalid_request', 'Use named public records without query parameters.')
  const [root, v, kind, key, story] = path
  const missing = () => fail(404, 'unavailable', 'No matching public record.')
  try {
    if (root === 'dashboard' && !v)
      return send(
        {
          cutoff: '2026-12-20',
          sessions,
          quotes,
          prices: { from: '2025-08', to: '2026-08', published: '2026-09-11', categories, regions },
          funds,
          companies,
          balances,
        },
        false,
      )
    if (root === 'status' && !v) return send(await status(), false)
    if (root === 'sources' && v && !kind) {
      const b = await revision(v)
      return b
        ? send({
            source: source(b, v),
            facts: [...b.weights, ...b.metrics].filter((x) => x.source === v),
          })
        : missing()
    }
    if (root !== 'editions' || !v) return missing()
    if (v === 'latest' && !kind) {
      const s = await status()
      return send({ ...s, coverage: ['amzn', 'msft', 'sea'] }, false)
    }
    const b = await edition(v)
    if (!b) return missing()
    if (!kind) return send({ ...b, registry, sampleIds })
    const e = b.events.find((e) => e.id === (kind === 'events' ? key : story))
    if (!e) return missing()
    if (kind === 'events' && path.length === 4)
      return send({
        ...dependencies(b, e.key),
        headline: headline(b, e.key),
        scenes: stages(e.key),
        limitations: 'Selected holdings only. No price or wage prediction.',
      })
    if (kind === 'examples' && path.length === 5 && isSample(key))
      return send(example(b, samples[key], e.key))
    return missing()
  } catch {
    return fail(503, 'archive_unavailable', 'The publication archive is temporarily unavailable.')
  }
}
