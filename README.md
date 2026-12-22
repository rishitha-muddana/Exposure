# Exposure

Exposure is a web dashboard that shows how much a news story or a local price change could affect one household's money. It takes the balances you enter, works out how much is tied to each company or expense, and shows the calculation behind every result.

![Exposure dashboard with a San Francisco budget and a sample portfolio](public/dashboard.png)

## Demo video

[![Opening frame of the Exposure demo video](docs/images/video.jpg)](Exposure.mp4)

The [one-minute demo](Exposure.mp4) follows an Amazon headline through a portfolio, then compares rent and gasoline in a monthly budget. The file is 77 MB, so you may need to download it to watch it.

## The problem

Percentages in the news are hard to apply to your own finances.

- **Gasoline rose 22.2% and rent rose 2.6%.** On $180 of gas and $2,800 of rent, the rent increase costs more: $72.80 a month against $39.96.
- **You own $4,000 of Amazon stock.** If you also hold index funds, your real stake is larger. In the sample portfolio it is $6,733.57, because VOO and VUG both own Amazon.

Exposure does this math for both cases and lets you replace the sample numbers with your own.

## What you can do

| Page | What it shows |
| --- | --- |
| **Dashboard** | Budget change, portfolio value, featured stories and all 14 calculations |
| **Portfolio** | Your holdings, returns compared with VOO, and total exposure to each company |
| **Stories** | Ten annotated articles, recent publisher headlines and an estimate for each stock story |
| **Sources** | The price data, fund filings and articles behind the numbers |
| **How it works** | Interactive diagrams that trace a story to a dollar amount |

You can also:

- Edit every balance and expense, or start from a blank form
- Test a different price move, or see your budget with rent held flat
- Paste your own headline for one of the eight tracked companies
- Export the calculations and their sources as a CSV

## How the numbers work

### Company exposure

Many people own the same company twice: directly and through funds. Exposure adds both parts together.

```text
exposure = direct shares + (VOO balance × company weight) + (VUG balance × company weight)
```

For Amazon in the sample portfolio:

| Source | Amount |
| --- | ---: |
| Direct shares | $4,000.00 |
| Through VOO | $1,668.67 |
| Through VUG | $1,064.90 |
| **Total** | **$6,733.57** |

![Portfolio page showing Amazon exposure from direct shares and two funds](docs/images/exposure.png)

The app tracks NVIDIA, Apple, Microsoft, Amazon, Tesla, Meta, Broadcom and Netflix. Fund weights come from Vanguard's SEC filings.

### Local costs

Each expense is multiplied by the change in its price category for the San Francisco area between August 2025 and August 2026.

| Expense | Before | Change | Added per month |
| --- | ---: | ---: | ---: |
| Rent | $2,800 | +2.6% | +$72.80 |
| Groceries | $600 | +2.2% | +$13.20 |
| Dining out | $340 | +4.1% | +$13.94 |
| Health care | $240 | −0.4% | −$0.96 |
| Gasoline | $180 | +22.2% | +$39.96 |
| Clothing | $140 | +1.8% | +$2.52 |
| **Total** | **$4,300** | | **+$141.46** |

### Headline estimates

For a stock story, the app looks at how that stock moved after similar headlines in the past.

1. It tags the headline with topics such as chips, streaming, regulation or product launches.
2. It compares those topics with past headlines about the same company. Rarer topics count for more.
3. It takes up to 30 of the closest trading sessions. With fewer than 12, it gives no estimate.
4. It averages the next-session returns and multiplies the result by your exposure.

For "Amazon adds creators and podcasts to Fire TV," the average move was +0.44%, or +$29.63 on the sample stake. The middle half of past moves ran from −0.75% to +1.77%.

![Amazon story showing the estimate, range and recorded result](docs/images/estimate.png)

The model is a nearest-neighbor search over 6,012 company sessions from 2012 to April 2020. It runs entirely in the browser.

## How accurate are the estimates?

**They are not good enough to trade on.** I tested the model on headlines from January 2019 to April 2020, using only earlier data to make each estimate.

| Measure | Model | Simple baseline |
| --- | ---: | ---: |
| Correct direction | 51.6% | 54.9% (always guess "up") |
| Average error | 2.065 points | 2.011 points (always guess "no change") |

The model did worse than both baselines across the 885 cases where it gave an estimate. That is why the app labels its estimates "Low confidence" and shows the range and the individual matches. Exposure is useful for seeing how much money is tied to a company, not for predicting its price. The full method is in [docs/OUTLOOK.md](docs/OUTLOOK.md).

## Run it locally

You need Node.js 24 and npm 11. The app needs no API keys, database or paid data.

```sh
git clone https://github.com/rishitha-muddana/Exposure.git
cd Exposure
npm ci
npm run dev
```

Then open http://localhost:3000.

For a production build:

```sh
npm run build
npm start
```

## Built with

- **App:** Next.js 16, React 19 and TypeScript
- **Calculations:** decimal.js, to avoid floating-point rounding errors with money
- **Charts:** SVG, without a chart library
- **Validation and feeds:** Zod and Saxes
- **Model preparation:** Python and TypeScript
- **Optional archive:** PostgreSQL
- **Testing:** Node test runner, Playwright and axe

## Project structure

```text
app/          Pages, styles and API routes
components/   Dashboard, portfolio, stories, charts and editor
lib/          Calculations, headline model and story data
lib/server/   News feeds, data sources and archive storage
data/         Saved model, test results and archived records
scripts/      Model training, data updates and benchmarks
db/           PostgreSQL migration for the optional archive
tests/        Unit, integration and browser tests
docs/         Model, deployment and testing notes
```

Start with `lib/dashboard.ts` for the financial calculations and `lib/outlook-model.ts` for the headline model.

## Tests

```sh
npm run lint
npm run typecheck
npm test
npm run test:evaluations
npm run test:integration
npx playwright install chromium
npm run test:production
```

These cover the calculations, model, data import, database and main browser flows, including keyboard use, accessibility checks and screens from 320 to 1440 pixels wide. GitHub Actions runs them on every push.

## Privacy

Balances and pasted headlines stay in the browser tab and disappear when you reload. The app has no accounts, analytics or tracking cookies. The news request sends none of your numbers.

## Data and limits

- **Local prices:** [Bureau of Labor Statistics](https://www.bls.gov/regions/west/news-release/2026/consumerpriceindex_sanfrancisco_20260911.htm) price indexes for the San Francisco area. Your own costs may have changed by a different amount.
- **Fund weights:** SEC filings for [VOO](https://www.sec.gov/Archives/edgar/data/36405/000003640526000657/xslFormNPORT-P_X01/primary_doc.xml) and [VUG](https://www.sec.gov/Archives/edgar/data/36405/000003640526000654/xslFormNPORT-P_X01/primary_doc.xml), with holdings as of September 30, 2026. Current weights may differ.
- **Stock prices:** closing prices from December 11 to 18, 2026. They do not update automatically, and returns leave out dividends and fees.
- **News:** the ten annotated stories are from December 9 to 20, 2026. Newer headlines load from nine public feeds when they are available.
- **Causes:** a price move after a headline does not mean the headline caused it.

Exposure is a personal project and is not financial advice.

## More documentation

- [How the headline model works](docs/OUTLOOK.md)
- [Deployment and operations](docs/OPERATIONS.md)
- [Test record](docs/VERIFICATION.md)
- [Font and icon licenses](docs/licenses)

Created by Rishitha Muddana.
