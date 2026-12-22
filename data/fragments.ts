// Compact synthetic parser fixtures. Never publish these documents.
import { seed } from '../lib/contracts'
export const xml =
  '<edgarSubmission xmlns="http://www.sec.gov/edgar/nport"><genInfo><seriesId>S000002839</seriesId><repPdDate>2025-12-31</repPdDate></genInfo>' +
  seed.weights
    .slice(0, 2)
    .map(
      (w, i) =>
        '<invstOrSec><name>' +
        (i ? 'Microsoft Corp' : 'Amazon.com Inc') +
        '</name><identifiers><isin value="' +
        w.instrument +
        '"/></identifiers><payoffProfile>Long</payoffProfile><assetCat>EC</assetCat><curCd>USD</curCd><units>NS</units><pctVal>' +
        w.pct +
        '</pctVal></invstOrSec>',
    )
    .join('') +
  '</edgarSubmission>'
export const bls =
  '<body>February 12, 2026<table><caption>Table 1. Seattle-Tacoma-Bellevue, WA, CPI-U by expenditure category for January 2026, not seasonally adjusted</caption><thead><tr><th>Percent change from Nov. 2025 Dec. 2025 Jan. 2026 Jan. 2025 Nov. 2025 Dec. 2025</th></tr></thead><tbody><tr><th>Food at home</th><td>-</td><td>-</td><td>100</td><td>2.2</td><td>-</td><td>0.7</td></tr></tbody></table></body>'
