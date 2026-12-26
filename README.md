<div align="center">

<img src="app/icon.svg" width="88" alt="Exposure logo">

# Exposure

**See how news and local prices affect your budget and investments.**

[**Live site**](https://rishitha-muddana.github.io/Exposure/) · [Demo](#demo) · [Features](#features) · [Getting started](#getting-started) · [How it works](#how-it-works) · [Accuracy](#how-accurate-are-the-estimates) · [Documentation](#documentation)

<a href="https://github.com/rishitha-muddana/Exposure/actions/workflows/verify.yml"><img alt="Test status" src="https://github.com/rishitha-muddana/Exposure/actions/workflows/verify.yml/badge.svg"></a>
<img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs&logoColor=white">
<img alt="React 19" src="https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white">
<img alt="TypeScript 5" src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white">
<img alt="Node.js 24" src="https://img.shields.io/badge/Node.js-24-5FA04E?logo=nodedotjs&logoColor=white">

<img src="public/dashboard.png" width="900" alt="Exposure dashboard with a San Francisco budget and a sample portfolio">

</div>

Exposure is a web dashboard that shows how much a news story or a local price change could affect one household's money. It takes the balances you enter, works out how much is tied to each company or expense, and shows the calculation behind every result.

## Demo

https://github.com/user-attachments/assets/a003d69c-9eb0-4389-b744-d69cfd1f57f3

This one-minute video follows an Amazon headline to a dollar estimate, then does the same for rent and gasoline in a monthly budget. It has sound. You can also [download it in full quality](Exposure.mp4) (77 MB) or [try the live site](https://rishitha-muddana.github.io/Exposure/).

<div align="center">
<a href="https://rishitha-muddana.github.io/Exposure/"><img src="docs/images/demo.gif" width="800" alt="Clip from the demo: past moves after similar headlines, Amazon exposure across shares and funds, and the estimated dollar change"></a>
</div>

This clip shows how an Amazon headline becomes a dollar estimate.

## Why Exposure?

Percentages in the news are hard to apply to your own finances.

- **Gasoline rose 22.2% and rent rose 2.6%.** On $180 of gas and $2,800 of rent, the rent increase costs more: $72.80 a month against $39.96.
- **You own $4,000 of Amazon stock.** If you also hold index funds, your real stake is larger. In the sample portfolio it is $6,733.57, because VOO and VUG both own Amazon.

Exposure does this math for both cases and lets you replace the sample numbers with your own.

## Features

- **Total company exposure:** adds your direct shares to the portion held through VOO and VUG
- **Local cost changes:** applies San Francisco area price changes to six monthly expenses
- **Headline estimates:** shows how a stock moved after similar headlines, with the range and every match
- **What-if scenarios:** test a different price move, or hold your rent flat
- **Your own numbers:** edit any balance or expense, or start from a blank form
- **Your own headlines:** paste one for any of the eight tracked companies
- **Visible math:** every result links to its calculation and source, and exports to CSV
- **Private by design:** your balances never leave the browser tab

<table>
<tr>
<td width="50%"><img src="docs/images/exposure.png" alt="Portfolio page showing Amazon exposure from direct shares and two funds"></td>
<td width="50%"><img src="docs/images/estimate.png" alt="Amazon story showing the estimate, range and recorded result"></td>
</tr>
<tr>
<td align="center"><b>Portfolio:</b> one company across shares and funds</td>
<td align="center"><b>Stories:</b> a headline turned into an estimate</td>
</tr>
</table>

## Getting started

### Requirements

- Node.js 24
- npm 11

You don't need any API keys, a database or paid data.

### Installation

```sh
git clone https://github.com/rishitha-muddana/Exposure.git
cd Exposure
npm ci
npm run dev
```

Then open http://localhost:3000.

### Hosted copy

The [live site](https://rishitha-muddana.github.io/Exposure/) is a static copy on GitHub Pages, [published on every push](.github/workflows/pages.yml). Everything on the dashboard works there. Publisher headlines are saved when the site is published, and the API and archived reports need the server version.

### Production build

```sh
npm run build
npm start
```

## How it works

### Company exposure

Many people own the same company twice: directly and through funds. Exposure adds both parts together.

```text
exposure = direct shares
         + VOO balance × company weight
         + VUG balance × company weight
```

For Amazon in the sample portfolio:

| Source | Amount |
| --- | ---: |
| Direct shares | $4,000.00 |
| Through VOO | $1,668.67 |
| Through VUG | $1,064.90 |
| **Total** | **$6,733.57** |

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

The model is a nearest-neighbor search over 6,012 company sessions from 2012 to April 2020. It runs entirely in the browser.

## How accurate are the estimates?

**They are not good enough to trade on.** I tested the model on headlines from January 2019 to April 2020, using only earlier data to make each estimate.

| Measure | Model | Simple baseline |
| --- | ---: | ---: |
| Correct direction | 51.6% | 54.9% (always guess "up") |
| Average error | 2.065 points | 2.011 points (always guess "no change") |

The model did worse than both baselines across the 885 cases where it gave an estimate. That is why the app labels its estimates "Low confidence" and shows the range and the individual matches. Exposure is useful for seeing how much money is tied to a company, not for predicting its price. The full method is in [docs/OUTLOOK.md](docs/OUTLOOK.md).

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
components/   Dashboard, charts and editor
lib/          Calculations and headline model
lib/server/   Feeds, sources and storage
data/         Saved model and test results
scripts/      Model training and data updates
db/           Optional PostgreSQL archive
tests/        Unit, database and browser tests
docs/         Model and deployment notes
```

Start with `lib/dashboard.ts` for the financial calculations and `lib/outlook-model.ts` for the headline model.

## Testing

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

> [!NOTE]
> Exposure is a personal project and is not financial advice.

## Documentation

- [How the headline model works](docs/OUTLOOK.md)
- [Deployment and operations](docs/OPERATIONS.md)
- [Test record](docs/VERIFICATION.md)
- [Font and icon licenses](docs/licenses)

## Author

**Rishitha Muddana**: [Portfolio](https://rishitha-muddana.github.io/) · [GitHub](https://github.com/rishitha-muddana)
