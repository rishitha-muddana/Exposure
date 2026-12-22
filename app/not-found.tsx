import Link from 'next/link'
export default function Missing() {
  return (
    <section className="subpage">
      <h1>Report unavailable</h1>
      <p>This address is invalid or the report is unavailable.</p>
      <Link className="button primary" href="/">
        Open the dashboard
      </Link>
    </section>
  )
}
