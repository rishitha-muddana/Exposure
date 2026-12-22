'use client'
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="subpage">
      <h1>We couldn’t load the report.</h1>
      <button className="button primary" onClick={reset}>
        Try again
      </button>
    </section>
  )
}
