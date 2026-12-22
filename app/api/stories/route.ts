import { fetchPress } from '@/lib/server/press'
type Bulletin = Awaited<ReturnType<typeof fetchPress>>
let last: Bulletin | undefined
let pending: Promise<Bulletin> | undefined
export async function GET(request: Request) {
  if (new URL(request.url).search) return new Response(null, { status: 400 })
  const ttl = last?.available ? 900_000 : 60_000
  if (!last || Date.now() - Date.parse(last.checkedAt) >= ttl) {
    pending ??= fetchPress().finally(() => {
      pending = undefined
    })
    last = await pending
  }
  return Response.json(last, {
    headers: {
      'Cache-Control': last.available
        ? 'public, max-age=60, s-maxage=900, stale-while-revalidate=120'
        : 'public, max-age=60',
    },
  })
}
