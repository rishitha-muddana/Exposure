import { notFound, redirect } from 'next/navigation'
import { edition, status } from '@/lib/server/store'
import { id, seed } from '@/lib/contracts'
import { decode, headline } from '@/lib/story'
import Link from 'next/link'
export default async function Story({
  params,
  searchParams,
}: {
  params: Promise<{ edition: string; event: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const args = await params
  if (!id.safeParse(args.edition).success || !id.safeParse(args.event).success) notFound()
  const b = await edition(args.edition).catch(() => undefined)
  const event = b?.events.find((e) => e.id === args.event)
  if (!b || !event || !decode(await searchParams, event.key)) notFound()
  // Old shared topic links open the relevant report without importing any previous persona.
  if (b.id === seed.id) redirect('/?report=' + (event.key === 'sea' ? 'groceries' : event.key))
  const archive = await status()
  const notice = archive.notices.find((n) => n.id === b.id)
  return (
    <div className="subpage method">
      <h1>Archived report · {b.cutoff}</h1>
      <section className="panel resource">
        {notice && (
          <p>
            {notice.state} · {notice.reason}
          </p>
        )}
        <h2>{headline(b, event.key)}</h2>
        <p>These records belong to a separate edition. The dashboard uses a separate December 2026 snapshot.</p>
        {b.sources.map((s) => (
          <Link key={s.id} className="textlink" href={'/sources/' + s.id}>
            {s.title} · {s.period}
          </Link>
        ))}
        <Link className="button primary" href="/">
          Open dashboard
        </Link>
      </section>
    </div>
  )
}
