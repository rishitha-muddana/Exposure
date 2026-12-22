import { type Stock } from './dashboard'
export type PressItem = {
  id: string
  title: string
  date: string
  publisher: string
  url: string
  stock: Stock | null
}
export type Article = PressItem & {
  body: string
  context: string
  art?: 'chip' | 'sf' | 'road' | 'server' | 'stream' | 'glasses' | 'cinema'
  angle?: string
  kind?: 'gas' | 'budget'
}

// Article dates are independent of market sessions and price-index windows.
// Editorial analysis stays separate from the headline model and the recorded closes.
export const articles: Article[] = [
  {
    id: 'export',
    title: 'Senate backs tighter controls on AI chip exports',
    publisher: 'Associated Press',
    date: '2026-12-20',
    stock: 'nvda',
    angle:
      'Tighter rules could limit chip sales abroad. The House still has to act. The model also matches general chip news, so a positive average can coexist with that risk.',
    art: 'chip',
    url: 'https://apnews.com/article/154d0d0aa1d72b540fdd49ca5e1e7cac',
    body: 'The Senate passed three bills aimed at tightening enforcement of export rules for advanced chips. The House still had to act when the story was published.',
    context:
      'NVIDIA sells the processors at the center of this debate. The vote took place after Friday’s close, so Friday’s price cannot reflect a response to the vote.',
  },
  {
    id: 'storage',
    art: 'server',
    title: 'A Microsoft partner looks to storage sites for AI computing',
    publisher: 'Tom’s Hardware',
    date: '2026-12-19',
    stock: 'msft',
    angle:
      'More computing capacity could bring in cloud customers. Opposition to the sites could delay construction and any new revenue.',
    url: 'https://www.tomshardware.com/tech-industry/data-centers/firm-plans-to-turn-self-storage-sites-into-tiny-ai-data-centers-with-microsoft-partnership-residents-protest-proposed-sites-as-developer-says-projects-are-solely-for-that-local-community',
    body: 'A developer working with Microsoft has proposed small data centers at 347 self-storage locations. Some local residents oppose the plans.',
    context:
      'Microsoft is the connection to this portfolio. A proposed location is not a completed data center, and the proposal gives no dollar return to shareholders.',
  },
  {
    id: 'pump',
    title: 'San Francisco gas prices dip to $5.32 a gallon',
    publisher: 'Contra Costa News',
    date: '2026-12-18',
    stock: null,
    kind: 'gas',
    art: 'road',
    url: 'https://contracosta.news/2026/12/18/aaa-california-gas-prices-fall-10-cents-as-holiday-road-trips-begin/',
    body: 'AAA’s weekly figures put San Francisco regular gasoline at $5.32 per gallon on December 18, down from $5.42 a week earlier.',
    context:
      'The comparison buys the same number of gallons at both prices. This one-week change is separate from the annual cost-of-living calculation.',
  },
  {
    id: 'glasses',
    art: 'glasses',
    title: 'Meta expands its lineup of AI glasses',
    publisher: 'Meta',
    date: '2026-12-18',
    stock: 'meta',
    angle:
      'More styles could attract new buyers. The financial question is whether sales will cover the cost of developing and marketing the glasses.',
    url: 'https://about.fb.com/news/2026/12/meta-2026-highlights-ai-glasses-data-centers-muse-youth-well-being/',
    body: 'In its annual review, Meta described more than 50 choices across five frame shapes for its connected glasses, alongside new audio and virtual reality hardware.',
    context:
      'The portfolio holds shares in Meta as a whole. Its filings do not assign a portion of each share to glasses, so the number below covers the entire company.',
  },
  {
    id: 'tv',
    art: 'stream',
    title: 'Amazon adds creators and podcasts to Fire TV',
    publisher: 'Amazon',
    date: '2026-12-17',
    stock: 'amzn',
    angle:
      'More shows could keep viewers on Fire TV longer and give Amazon more ads to sell. The announcement gives no revenue figure, and retail and cloud sales also move AMZN.',
    url: 'https://www.aboutamazon.com/news/devices/fire-tv-creators-podcasts',
    body: 'Amazon says Fire TV now brings together more than 500 creators and podcasts, moving online shows onto the same screen as streaming services.',
    context:
      'Fire TV is one part of Amazon. Shares in the company also include its retail and cloud businesses. The amount below reflects that entire holding.',
  },
  {
    id: 'memory',
    title: 'Apple commits to more US-made memory chips',
    publisher: 'Apple',
    date: '2026-12-16',
    stock: 'aapl',
    angle:
      'Another source of memory could reduce supply disruptions. Higher manufacturing costs could also squeeze Apple’s margins.',
    art: 'chip',
    url: 'https://www.apple.com/newsroom/2026/12/micron-and-apple-expand-partnership-with-american-made-memory/',
    body: 'Apple and Micron expanded their supply agreement. The deal includes purchases from Micron’s memory plant in Manassas, Virginia.',
    context:
      'The portfolio tracks Apple as the buyer. Micron is outside the eight companies measured here, so any additional stake through the funds remains in the remainder.',
  },
  {
    id: 'europe',
    title: 'Tesla gets a green light for hands-free driving in Europe',
    publisher: 'Associated Press',
    date: '2026-12-15',
    stock: 'tsla',
    angle:
      'Tesla can now sell the driving feature in another market. Revenue depends on how many drivers pay for it.',
    art: 'road',
    url: 'https://apnews.com/article/02a3e4627355828bf50df93b79e9b5ed',
    body: 'Tesla secured European approval for hands-free driving technology, giving it another feature to offer in a region where it has been trying to rebuild sales.',
    context:
      'Approval opens a market. It does not say how many customers will pay for the feature. The figure below measures how much of the portfolio is tied to Tesla.',
  },
  {
    id: 'holidays',
    art: 'cinema',
    title: 'Netflix tries a different holiday lineup',
    publisher: 'Netflix',
    date: '2026-12-15',
    stock: 'nflx',
    angle:
      'A holiday collection could help Netflix keep subscribers through December. The announcement gives no measure of cancellations or new signups.',
    url: 'https://about.netflix.com/en/news/find-the-holiday-thing-you-didnt-know-was-a-holiday-thing',
    body: 'Netflix announced a holiday collection for the US and UK that groups more than 70 titles into playful seasonal categories.',
    context:
      'A Netflix subscription and a Netflix investment are separate. Even with no shares purchased directly, a fund can make this story relevant.',
  },
  {
    id: 'sf',
    title: 'What rising prices mean for a San Francisco budget',
    publisher: 'Mission Local',
    date: '2026-12-14',
    stock: null,
    kind: 'budget',
    art: 'sf',
    url: 'https://missionlocal.org/2026/12/san-francisco-what-residents-can-no-longer-afford/',
    body: 'San Francisco residents told Mission Local about cutting back on small pleasures, from a morning coffee to a stop at the bookstore. How far would the same budget stretch if you changed nothing?',
    context:
      'The interviews explain the question. The numbers come from six local price indexes published by the Bureau of Labor Statistics. The same purchases are priced a year apart.',
  },
  {
    id: 'silicon',
    title: 'Broadcom’s AI chip sales reach $22.3 billion',
    publisher: 'Broadcom · SEC',
    date: '2026-12-09',
    stock: 'avgo',
    angle:
      'Strong chip sales point to demand for AI infrastructure. If buyers already expected faster growth, the shares could still fall.',
    art: 'chip',
    url: 'https://www.sec.gov/Archives/edgar/data/1730168/000173016826000089/avgo-11012026x8kxex99.htm',
    body: 'Broadcom reported $22.3 billion in AI semiconductor revenue in its fiscal fourth quarter, up 245% from the same quarter a year ago.',
    context:
      'Revenue is a company measurement. The change in the value of a share depends on its market price. Even without direct shares there may be a stake through both index funds.',
  },
]
export const gasPrior =
  'https://contracosta.news/2026/12/11/aaa-california-pump-prices-continue-falling-but-remain-higher-than-last-year/'
export const localStory = articles.find((s) => s.id === 'sf')!
export const storyFor = (stock: Stock) => articles.find((s) => s.stock === stock)!
export function pressDay(d: string) {
  return new Date(d).toLocaleDateString('en-CA', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
}
