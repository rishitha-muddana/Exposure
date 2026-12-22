# From a headline to a portfolio change

For “Amazon adds creators and podcasts to Fire TV”, the model finds 30 Amazon sessions with related topics. Seventeen were up. The average return was +0.44% and the middle half ran from −0.75% to +1.77%. Apply that average to the $6,733.57 AMZN stake and the estimated change is +$29.63. A move of the same size on a different balance changes the dollars.

## How it works

1. The story supplies a ticker and a headline. In **Try a headline**, the reader chooses the ticker and supplies the text. The model does not read the article body. Editors wrote the business context on the ten dated stories. Newly published articles retain their own titles and source links.
2. [The extractor](../scripts/extract-news.py) keeps historical titles that name exactly one tracked company. It skips certain price reports, uses FB for Meta and limits Broadcom to the period after the 2016 merger. It normalizes repeated titles and drops repeats within three days. The first trading date strictly after a headline’s calendar date supplies the label. Its return equals the change from the previous adjusted close, in basis points. The archive’s posting times vary in precision.
3. [The model](../lib/outlook-model.ts) tags topics by matching a fixed vocabulary. The weights are log((1 + event count) / (1 + feature count)) + 1. The weighted cosine score is the weight of shared topics divided by the geometric mean of the two total topic weights. Outcomes never enter the similarity score. Identical feature sets for a company and session collapse to one example.
4. Keep the best match per company session with a score of at least 0.38. Rank by similarity, breaking ties in favor of later dates. Use the closest 30 sessions. Fewer than 12 means the model withholds its estimate. It reports the arithmetic mean and interpolated 25th and 75th percentiles, rounded to 0.01 percentage points. These percentiles describe the sample. They do not bound future moves or quantify the probability of this headline’s outcome.
5. [The browser](../lib/outlook.ts) multiplies the displayed percentage by the full-precision exposure to the stock, including the estimated portions in VOO and VUG. The result assumes all other investments stay flat. The manual slider and individual bar selections leave account balances and the original estimate unchanged.
6. A recorded result appears only when both closes exist in the dashboard’s Dec 11–18 snapshot. That comparison uses regular closing prices. Dates on old articles refer to the first session following publication. A recorded change includes all market influences.

## How well did it work?

The [evaluation](../scripts/train-outlook.ts) freezes the index and weights before January 2019. The later sample through April 1, 2020 has 1,533 distinct company sessions. The first title in deterministic publication date and normalized text order represents each session. The model issued 885 estimates and abstained on the rest. Direction matched in 457 cases (51.6%). An always-up baseline matched in 486 (54.9%). Mean absolute error was 2.065 percentage points compared with 2.011 for zero change. The comparison uses the same scored sessions. Zero, up and down are separate directions.

The deployed model then refits using the full history. It includes 10,494 feature sets across 6,012 company sessions from 2012 through April 2020. This is a historical simulation. The vocabulary can miss negation, sentiment, a different event in the same category and changes in a business over time. Headline selection, incomplete coverage, market-wide moves and the age of the archive all limit predictive use. No outperformance or causal relationship has been established.

## Reproduce the model

The app runs with the [saved model](../data/outlook.json) and [validation results](../data/outlook-validation.json). No raw article text or raw price files are required at runtime. To refit, use Python 3.11+ and the project’s Node 24 dependencies. Save the following ZIP files outside the project, in the same working directory as each other.

| Local name | Source |
| --- | --- |
| headlines.zip | [Miguel Aenlle, analyst_ratings_processed.csv](https://www.kaggle.com/datasets/miguelaenlle/massive-stock-news-analysis-db-for-nlpbacktests?select=analyst_ratings_processed.csv), single-file ZIP |
| partners.zip | [Miguel Aenlle, raw_partner_headlines.csv](https://www.kaggle.com/datasets/miguelaenlle/massive-stock-news-analysis-db-for-nlpbacktests?select=raw_partner_headlines.csv), single-file ZIP |
| prices.zip | [Jackson Crow, Stock Market Dataset](https://www.kaggle.com/datasets/jacksoncrow/stock-market-dataset), full ZIP including the stocks directory |

From the project root, replace the directory in these commands with your working directory.

```sh
python3 scripts/extract-news.py /path/to/archives
node --import tsx scripts/train-outlook.ts /path/to/archives/pairs.json
npm test
```

The first step creates a temporary pairs file alongside the archives. Keep these outside the application. The training step regenerates both JSON files. Rerun both steps if the source files or vocabulary change and review the validation results before releasing the update.
