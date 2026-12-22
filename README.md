# Exposure

How much more would the same purchases cost in San Francisco? How much of an investment account is tied to the company in a headline? Exposure connects news to a household’s editable balances, shows the arithmetic and lets the reader test another assumption.

![San Francisco briefing](public/dashboard.png)

## Try it locally

Use Node.js 24 and npm 11 in this directory.

```sh
npm ci
npm run dev
```

Open [the dashboard](http://localhost:3000/). For a production run, stop the development process, run `npm run build` and then `npm start`. The shipped dashboard works without credentials, a database or a market data subscription.

## Follow a story

1. On the [dashboard](http://localhost:3000/), compare rent and gasoline. A 2.6% increase on $2,800 of rent adds more dollars than a 22.2% increase on $180 of fuel. Open **View breakdown**. Six expenses totaling $4,300 would cost $4,441.46 a month after applying the San Francisco area’s August 2025 to August 2026 price changes. Rent accounts for $72.80 of the increase. Choose **Rent held flat** to see the increase fall to $68.66. Switch between **Spending** and **Change** to see which expenses make up the budget and which add the most to the increase.
2. In [Portfolio](http://localhost:3000/portfolio), **Holdings** lists the investments in the account. The example has $45,000 in VOO, $25,000 in VUG and $30,000 split between NVIDIA, Apple, Microsoft, Amazon, Tesla and Meta. Select a fund to see its holdings by company. Select **vs. VOO** to compare price returns from the Dec 11 close. Move across the graph or use the arrow keys to inspect each trading session.
3. Switch to [Company exposure](http://localhost:3000/portfolio?view=exposure). NVIDIA appears in both funds and is held directly. Its $15,141.38 includes $8,000 in direct shares plus an estimated $7,141.38 in the funds. Those dollars are already part of the $100,000 portfolio. In **Position breakdown**, choose a source to highlight its share of the position. [Choose Amazon](http://localhost:3000/portfolio?company=amzn) and select **AMZN estimate** for the Fire TV story. Netflix comes entirely through the two funds. The dollar amounts in **Stock exposure** show the Dec 18 stake. Switch between **1D** and **1W** to measure the share price change from Dec 17 or Dec 11. Each tile opens its matching calculation.
4. Open the [Amazon Fire TV story](http://localhost:3000/stories?story=amzn). The forecast appears directly below the headline. The historical model estimates +0.44% for the next session. At the current $6,733.57 stake that would mean +$29.63. Open **Test your own move** for the lower and upper scenarios, or select a historical bar. The headline estimate stays fixed. The recorded close is shown separately. Use **Try a headline** for another company or your own text.
5. Choose **Edit numbers**. Set direct NVIDIA shares to zero and check the remaining exposure. **Start blank** clears all sample balances. Changes stay in this tab and clear on reload. **Export CSV** saves the 14 calculations and their sources locally, including any edited amounts.
6. Open [How it works](http://localhost:3000/method). **Company news** traces the chip export story through individual NVIDIA shares and two funds. **Local prices** shows how six expenses add up to the San Francisco budget change. Select the headline to read it, the balance to edit it, or **Open story & estimate** to inspect the stock calculation.

## What connects a story to a dollar amount?

The server reads nine public news feeds. Each investment story maps to a ticker. In the browser, a [nearest-neighbor model](docs/OUTLOOK.md) compares the headline with earlier coverage of that stock, finds the returns that followed, and averages those returns. The dollar calculation uses the direct shares and both funds. You can inspect every match and change the amount you own. Pasted text and balances stay in the browser.

The model got direction right in 51.6% of cases with an estimate in its historical test. Always guessing “up” scored 54.9%. The estimates are low confidence. Price changes have many possible causes. The [archive editor](docs/OPERATIONS.md#optional-editorial-selection) runs independently of the dashboard.

## Dates and scope

- [Local costs](https://www.bls.gov/regions/west/news-release/2026/consumerpriceindex_sanfrancisco_20260911.htm) apply six unadjusted CPI-U rates to one month of spending at August 2025 prices. The rates cover the San Francisco–Oakland–Hayward area. Yearly figures multiply the monthly difference by twelve. The December San Francisco gasoline story has a separate weekly calculation.
- [VOO](https://www.sec.gov/Archives/edgar/data/36405/000003640526000657/xslFormNPORT-P_X01/primary_doc.xml) and [VUG](https://www.sec.gov/Archives/edgar/data/36405/000003640526000654/xslFormNPORT-P_X01/primary_doc.xml) weights use Sep 30, 2026 holdings reported on Nov 27. These weights may have changed. Eight companies are measured individually. Remaining fund assets and any unclassified balance stay in the total.
- The [account chart](http://localhost:3000/portfolio) works backward from Dec 18, 2026 balances using six regular-session closing prices and unchanged share counts. It uses each ETF’s own price. Changes exclude dividends, fees and contributions. Other holdings stay flat.
- The ten annotated [articles](http://localhost:3000/stories) are dated Dec 9–20, 2026. Newer publisher links can appear automatically. Price data, company weights and annotations use a reviewed snapshot. See [Sources](http://localhost:3000/sources) and [How it works](http://localhost:3000/method) for the inputs and calculations.

## Project map

| Location | Purpose |
| --- | --- |
| `lib/dashboard.ts` | Dated observations, links, decimal calculations, coverage and export |
| `components/portfolio.tsx`, `components/market.tsx`, `components/briefing.tsx` | Positions, price history, exposure, articles and story calculations |
| `lib/stories.ts`, `lib/server/press.ts`, `app/api/stories/` | Curated articles, publisher feeds and bounded response cache |
| `components/workspace.tsx`, `dashboard.tsx`, `editor.tsx` | Tab state, controls, filters, accessible dialogs and validation |
| `components/outlook.tsx`, `lib/outlook*.ts`, `data/outlook*.json` | Browser inference, model inputs, test results, estimate ranges and observed moves |
| `components/charts.tsx`, `pictograms.tsx`, `detail.tsx` | Charts, category drawings, fund paths and rent scenarios |
| `app/sources/`, `app/method/` | Evidence, interactive flowcharts, formulas and correction replay |
| `lib/engine.ts`, `lib/contracts.ts`, `data/edition.json` | Decimal primitives and original audited records |
| `lib/server/`, `db/`, `scripts/` | Optional versioned archive, source adapters, ingestion and replay |
| `tests/` | Calculation, ingestion, editorial, PostgreSQL and browser checks |

The read-only dashboard dataset is available under [GET /api/v1/dashboard](http://localhost:3000/api/v1/dashboard). The optional publication pipeline handles the original three archived topics independently. New dashboard releases require a reviewed snapshot.

## Verify

```sh
npm run lint
npm run typecheck
npm test
npm run test:evaluations
npm run test:integration
npx playwright install chromium
npm run test:production
```

The database test starts its own temporary cluster. After building, run the browser suite alone with `npm run test:e2e`. Set `PW_CHANNEL=chrome` to use installed Chrome. Production tests use port 3249. Screenshots are written to `test-results/`.

See [verification](docs/VERIFICATION.md), [operation and deployment](docs/OPERATIONS.md), [artwork](public/art/) and [licenses](docs/licenses/).

Rishitha Muddana · Exposure
