# Verification record

Local production build checked on December 20, 2026 in San Francisco. Portfolio prices cover Dec 11–18, 2026. The local price comparison covers August 2025 to August 2026. The separate versioned publication archive retains its original March edition.

Node 24.24.0 and npm 11.21.3 were used on macOS with Apple silicon. The dependency set was reused from the locally installed lockfile. Lint, strict TypeScript, archive data verification and the optimized Next.js production build passed.

| Suite | Passed | Scope |
| --- | ---: | --- |
| Dashboard, model, engine and pipeline | 36 | Historical validation, per-stock matching, sparse results, session alignment, fund exposure, feed mapping, fourteen San Francisco and investment calculations, rent held flat, closing price returns for the portfolio and VOO, ten articles, RSS and Atom parsing, fund weights, direct balances, historical prices, export, ingestion and archived records |
| Editorial | 30 | Approved references, invalid proposals, fallback, budgets, provider failure and cache behavior |
| PostgreSQL | 1 | Isolated local cluster, migrations, contention, revision replay, parity and withdrawal |
| Browser | 28 | Direct story links, first-screen estimates, company view resets, Amazon estimates, ranges, keyboard bar selection, historical outcomes, local headline scoring, Chrome production build, all 14 detail views and ten stories, adaptive spending headline, both interactive flowcharts, changes to the inputs, feed recovery, charts, holdings, fund drilldown, negative costs, input bounds, chart controls, daily and weekly price changes, keyboard focus, scenarios, source links, CSV, privacy, correction replay and API responses |
| **Total** | **95** | **Zero failures** |

Browser checks used CSS widths of 320, 375, 390, 720, 860, 900, 1024 and 1440 pixels. Automated accessibility checks used axe on the dashboard, holdings, company exposure, Stories, a local article, the Amazon estimate, the custom headline form, the rent scenario, price returns, budget detail, expanded investment detail, editor, sources and both How it works views. Manual screenshot review included wide and narrow layouts and the negative-cost and large-balance case. This does not establish full accessibility conformance or cross-browser compatibility.

Personal inputs were checked for absence from the URL, browser storage and observed network requests. The browser test confirms the exported file contains edited numbers. That file is private to the person who downloads it.

The browser tests supply controlled feed responses, including an outage and a new article. A separate network check reached all nine feeds and returned 21 items, including an Amazon headline about delivery. The final model and its validation summary were reproduced byte for byte from the intermediate training pairs. The [model report](OUTLOOK.md) covers the historical performance limitations. These results cover the local production build. External publishers may change their pages. A hosted deployment, live worker credentials, production database, external model provider, other browser engines and physical devices were outside this run. The timing figures shown on the method page use the saved [synthetic benchmark](../data/benchmark.json).
