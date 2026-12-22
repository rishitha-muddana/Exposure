# Operation and deployment

## Vercel

Use the repository root, which contains package.json, as the project root. Select Next.js, Node 24.x, `npm ci` and `npm run build`. Keep the default Next.js output. The server routes and per-request CSP nonce require a server runtime. The complete static media files ship under `public/`. Do not run encoders or importers in a web request.

Leave `DATA_MODE=packaged` or omit it. Set `PUBLIC_SITE_URL` to the final HTTPS origin without a trailing slash once available for social preview metadata. No database is needed to publish the pinned edition. Check the selected plan's current [runtime support](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) and [limits](https://vercel.com/docs/functions/limitations). Keep preview and production resources separate.

On a future preview, verify the root, `/portfolio`, `/portfolio?view=exposure`, `/stories`, `/api/stories`, `/?report=rent`, `/?report=msft`, sources, mobile layout, the rent scenario, price returns, editing, reset and CSV export. Review provider logs and retention controls, and configure platform rate limits before public traffic. The included API limiter is per process. The app sets no tracking cookies and contains no analytics. Ordinary infrastructure can see request metadata. Avoid putting private data into URLs.

## Dashboard releases

The 14 calculations use reviewed observations. Inspect the San Francisco area price changes for August, September fund weights and six closing prices per security in `lib/dashboard.ts`, ten December articles in `lib/stories.ts` and the separate archived records in `data/edition.json`. The linked sources are available in the dashboard without network calls during the calculation. A new dashboard release requires review of dates, weights, links, presentation copy, test examples and the public snapshot endpoint together. Do not mutate an old archive edition to update the dashboard.

## Publisher feeds

The dashboard and Stories page request `/api/stories` without query parameters. The server reads nine fixed HTTPS feeds. Apple, NVIDIA, Microsoft, Meta and Amazon publish their own news. Three TechCrunch tag feeds cover Tesla, Netflix and Broadcom, with an explicit company name required in the title. Mission Local covers San Francisco. It checks each link against the publisher origin and limits reads to 1 MB and 4.5 seconds per feed. It selects up to four items per feed from the past 30 days. Mission Local requires cost-related keywords. The dashboard gives newer headlines priority over archived picks. Links and attributed headlines are separate from the dated story analyses. The stock model runs in the browser and shares no balances or pasted text with the feed endpoint. See [model maintenance](OUTLOOK.md).

The server shares concurrent requests and caches successful checks for 15 minutes per instance. An empty set of reachable feeds retries after a minute. CDN caches can also serve responses. The browser rechecks every 15 minutes while visible and provides a refresh button. When feeds are unavailable, the ten annotated articles and calculations stay accessible. The feeds do not refresh market or CPI data.

## Optional archive

The original publication service runs independently of the dashboard. Its database and editorial settings affect archive records and APIs. Legacy links for the packaged topics open the matching dashboard report. Earlier persona and playback selections are discarded.

Use separate PostgreSQL roles for migration, worker and read-only web traffic. All database connections should use the host's recommended verified TLS settings. Inject secrets only into their intended environment. Next.js reads web variables from its deployment environment or `.env.local`. The CLI reads exported environment variables. Do not put credentials in source files. See [the environment example](../.env.example).

1. Apply `npm run db:migrate` with `MIGRATION_DATABASE_URL` pointing to the target database. The migration can run repeatedly. Use a dedicated schema or database with restricted creation privileges.
2. Give the worker SELECT and INSERT on the application tables and UPDATE on runs, worker_cache, publication_pointer and publication_notices. Rollback also needs DELETE on publication_notices. Grant the web role SELECT on editions, edition_members, publication_pointer, publication_notices and runs only. Allow schema usage for both.
3. Set `WORKER_DATABASE_URL` on the isolated worker using a direct or session-pooled connection for the advisory lock. Run `npm run db:seed` twice. The expected second outcome is unchanged.
4. Configure an accurate SEC operator identity and contact email in `SEC_USER_AGENT`. Follow [SEC fair access](https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data) and [EDGAR API guidance](https://www.sec.gov/search-filings/edgar-application-programming-interfaces). Missing contact disables SEC fetches. The BLS adapter remains independent.
5. Run `npm run data:sync -- --mode dry-run`. Public documents may be read. With a worker connection it can record checks and cache documents. It leaves the active edition unchanged. Without a connection it uses the packaged baseline and memory. Review outcomes before activating writes.
6. Use `SYNC_TARGET=preview` first. Run `npm run data:sync -- --mode sync` with the matching worker URL. A complete candidate receives its own immutable ID. Verify dates, report revision and expected differences. Change the web settings to `DATA_MODE=postgres` and a pooled read-only `DATABASE_URL`. Repeat separately for production with `SYNC_TARGET=production` only after review.

## Refresh and recovery

The workflow is disabled until the repository variable `EXPOSURE_SYNC` equals `enabled`. It targets a trusted main branch and the production environment. Configure environment protection and worker secrets there. It supports manual dispatch and a daily 11:17 UTC schedule. Concurrency is one. Disable the variable to stop scheduled imports. No website action launches an import.

Source reads have an explicit URL allowlist, body and time limits, conditional cache, redirect rejection, backoff and a shared sequential SEC pace below two requests per second. The worker checks up to 60 recent Vanguard reports for the approved series and share classes. Inspect any new amendment against the official filing before supplying its exact accession in `APPROVED_AMENDMENT` for a manual run. New issuer financial statements are review candidates. The worker checks accession, reporting scope and USD company facts. A new fiscal period requires an approved event, metric selection and corresponding template updates before publishing it as a company story. A consolidated metric alone cannot establish an AWS segment fact.

A missing annual grocery rate, changed document layout or unresolved identity is withheld. Failed channels keep their prior dated observations. Valid independent changes can publish while the run reports review_required and exits with code 2. Inspect runs, checks, staged and worker_cache privately. No raw fetch body is served by the public API. Review source evidence and scrub diagnostic records before sharing. A complete successful check older than 48 hours is overdue. Fund and regional periods older than 180 and 120 days respectively are marked old by the archive status endpoint.

An advisory lease serializes worker jobs. A short transaction locks the parent pointer and writes related records atomically. Repeating the same manifest leaves the pointer unchanged. Investigate conflicting revisions against the parent and rerun after review. If the active revision must be withdrawn, disable automatic sync, verify the database target, then run `npx tsx scripts/worker.ts rollback EDITION_ID` with the active ID and matching `SYNC_TARGET`. This restores the prior pointer and records a notice while retaining historical evidence. Revert the app version independently through the deployment provider. Packaged mode remains available during an outage.

## Public endpoints

All are same-origin read-only GETs under `/api/v1/`. Unknown IDs and unsupported query strings fail validation. Only named sample IDs are accepted.

- `dashboard` gives the dated dashboard dataset with published measurements and example amounts.
- `status` and `editions/latest` give mode, freshness, notices and latest pointer.
- `editions/{id}` returns the immutable public bundle.
- `editions/{id}/events/{eventId}` returns scene and evidence bindings.
- `editions/{id}/examples/{sampleId}/{eventId}` returns a calculated public trace.
- `sources/{revisionId}` returns the source and its extracted facts.

Status is revalidated separately from versioned payloads. Withdrawn records remain inspectable with a warning. Use status before interpreting an old link. In packaged mode IDs are resolved against the shipped snapshot. An unknown edition never takes on the packaged edition’s values.

## Optional editorial selection

The default is deterministic. The optional worker adapter calls the Anthropic Messages endpoint with a forced structured tool and no execution privileges. The model selects one of two introductions and returns a complete ordered list of approved fact IDs, units, dates and revisions. The validator checks these references and the underlying bundle before accepting the selection. No free-form model text is published. Only approved public metric records and short locators are sent. Financial arithmetic, source discovery, eligibility and household relationships remain independent.

To enable it on a trusted worker, supply `EDITORIAL_MODE=model`, `EDITORIAL_MODEL` and `EDITORIAL_API_KEY`. Review current provider pricing. Supply a conservative **upper bound** for the entire allowed input, tool definition and up to 900 output tokens as `EDITORIAL_CALL_CEILING_USD`. Set positive `EDITORIAL_MAX_COST_USD` and `EDITORIAL_MAX_CALLS`. The worker reserves that bound for each attempted request and caps requests at three per run. Cost protection depends on the operator's price bound. Set a provider spending limit too. A cache hit, exhausted allowance, missing key, timeout or rejected answer never triggers an unbounded retry. Set `EDITORIAL_MODE=templates` to disable the provider.

## Assets and scope

The dashboard uses SVG charts, original category drawings and [editorial illustrations](../public/art/). Inter is self-hosted through Fontsource. Lucide supplies the interface icons. The pinned data records contain short factual extracts and source links. No user accounts, trades, price feed, multi-hop fund model, notifications or account connectors are enabled. Broader issuer and regional coverage requires a new source mapping, verified vintage, examples and tests.
