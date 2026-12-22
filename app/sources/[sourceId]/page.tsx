import { id, source } from '@/lib/contracts'
import { revision } from '@/lib/server/store'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { External } from '@/components/workspace'
export default async function SourcePage({ params }: { params: Promise<{ sourceId: string }> }) {
  const key = (await params).sourceId
  if (!id.safeParse(key).success) notFound()
  const b = await revision(key).catch(() => undefined)
  if (!b) notFound()
  const record = source(b, key)
  if (!record) notFound()
  return (
    <div className="subpage method">
      <h1>{record.title}</h1>
      <section className="panel resource">
        <h2>
          {record.publisher} · {record.kind}
        </h2>
        <p>
          Period ending {record.period} · Published {record.published}
        </p>
        <p>
          {record.accession} {record.locator}
        </p>
        <External href={record.url}>Open original</External>
        {b.weights
          .filter((w) => w.source === key)
          .map((w) => (
            <p key={w.id}>
              {w.issuer.toUpperCase()} · {w.instrument} · {w.pct}%
            </p>
          ))}
        {b.metrics
          .filter((m) => m.source === key)
          .map((m) => (
            <p key={m.id}>
              {m.id} · {m.value} {m.unit}
            </p>
          ))}
        <Link className="textlink" href="/sources">
          All dashboard sources
        </Link>
      </section>
    </div>
  )
}
