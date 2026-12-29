import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import { seed } from '../lib/contracts'
import { storyUrl } from '../lib/story'
import { calculate, example, topics } from '../lib/dashboard'
import { money } from '../lib/engine'
import { outlook, impact } from '../lib/outlook'
import { storyFor } from '../lib/stories'

const btn = (p: Page, name: string | RegExp) =>
  p.getByRole('button', { name, exact: typeof name === 'string' })
const panel = (p: Page) => p.getByRole('dialog')
const close = async (p: Page) => {
  await p.keyboard.press('Escape')
  await expect(panel(p)).toHaveCount(0)
}
async function check(p: Page) {
  const issues = (
    await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  ).violations
  expect(
    issues.map((v) => [v.id, v.nodes.slice(0, 3).map((n) => n.target + ' ' + n.failureSummary)]),
  ).toEqual([])
}
async function fit(p: Page) {
  expect(
    await p.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll('dialog')]
        .map((el) => el.scrollWidth - el.clientWidth)
        .filter((x) => x > 1),
    ),
  ).toEqual([])
}
async function load(p: Page, path = '/') {
  await p.goto(path, { waitUntil: 'networkidle' })
}
async function capture(p: Page, name: string) {
  await p.screenshot({ path: test.info().outputPath(name + '.png'), animations: 'disabled' })
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/stories', (route) =>
    route.fulfill({ json: { available: 5, items: [], checkedAt: '2026-12-20T18:00:00Z' } }),
  )
})
test('server dashboard, accessible charts, navigation and no media fetch', async ({ page, request }) => {
  const response = await request.get('/')
  expect(response.headers()['content-security-policy']).toContain('nonce-')
  expect(await response.text()).toContain('$15,141.38')
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await load(page)
  expect(
    await page.evaluate(() =>
      performance.getEntriesByType('resource').some((r) => r.name.includes('.mp4')),
    ),
  ).toBe(false)
  await check(page)
  const trigger = btn(page, /^Groceries /)
  await trigger.press('Enter')
  await expect(panel(page)).toContainText('+$13.20')
  await expect(panel(page)).toContainText('$102.20')
  await check(page)
  await close(page)
  await expect(trigger).toBeFocused()
  await btn(page, 'Edit numbers').click()
  await check(page)
  await close(page)
  await btn(page, 'All 14 calculations').click()
  await page.locator('.report').filter({ hasText: 'Meta shares' }).click()
  await panel(page).locator('summary').first().click()
  await expect(panel(page)).toContainText('4.232376484505%')
  await expect(panel(page)).toContainText('+$0.01')
  await check(page)
  expect(errors).toEqual([])
})
test('open all 14 calculations, inspect the evidence and reset the scenario', async ({ page }) => {
  await load(page)
  const reports = page.locator('.report')
  await expect(reports).toHaveCount(4)
  await btn(page, 'All 14 calculations').click()
  await expect(reports).toHaveCount(14)
  const b = calculate(example)
  for (const [i, row] of b.rows.entries()) {
    await reports.nth(i).click()
    const dialog = panel(page)
    await expect(dialog.locator('.equation')).toContainText(money(row.delta, true))
    await expect(dialog.locator('figure svg').first()).toBeVisible()
    await expect(dialog.getByRole('link').first()).toHaveAttribute('href', /^https:\/\//)
    await dialog.getByRole('slider').press('Home')
    if (row.kind === 'cost') await expect(dialog.locator('.trial')).toBeVisible()
    await btn(page, 'Reset').click()
    await expect(dialog.locator('.sim')).toContainText(
      money(
        row.kind === 'cost'
          ? row.delta
          : impact(row, outlook(row.id, storyFor(row.id).title).estimate!.mean),
        true,
      ),
    )
    await close(page)
  }
})
test('San Francisco prices, rent assumptions and annualization stay separate from holdings', async ({
  page,
}) => {
  await load(page)
  await expect(page.locator('body')).not.toContainText(
    /Seattle|Los Angeles|New York|Chicago|Metro area|Compare areas|Example budget|No account|Example portfolio/,
  )
  await expect(page.getByLabel('Metro area')).toHaveCount(0)
  await expect(page.locator('.citystats h1')).toContainText('Gas prices rose faster.')
  await expect(page.locator('.citystats p')).toContainText('$72.80 a month')
  await expect(page.locator('.citystats p')).toContainText('$39.96')
  await expect(page.locator('.citychange')).toContainText('$4,441.46')
  await expect(page.locator('.budget .figure')).toHaveText('+$141.46')
  await btn(page, 'View breakdown').click()
  await expect(panel(page).locator('.ledger button')).toHaveCount(6)
  await btn(page, /Rent held flat/).click()
  await expect(panel(page).locator('.ledger')).toContainText('+$68.66')
  await expect(panel(page).locator('.ledger')).toContainText('$4,368.66')
  await expect(panel(page).locator('.ledger button').first()).toContainText('0.0%')
  await capture(page, 'rent')
  await check(page)
  await close(page)
  await btn(page, 'Yearly').click()
  await expect(page.locator('.budget .figure')).toHaveText('+$1,697.52')
  await expect(page.locator('.citystats p')).toContainText('$873.60 a year')
  await expect(page.locator('.account .valuation')).toHaveText('$100,000.00')
  await btn(page, 'Change').click()
  await expect(page.locator('.barcol')).toHaveCount(6)
  await btn(page, /^Gasoline /).click()
  await expect(panel(page)).toContainText('$122.20')
  await btn(page, '+5%').click()
  await expect(panel(page).locator('.sim')).toContainText('+$108.00')
  await close(page)
  await btn(page, 'Monthly').click()
  await btn(page, 'Spending').click()
  await expect(page.locator('.wheel')).toContainText('$4,441.46')
  await btn(page, /^Groceries /).focus()
  await expect(page.locator('.wheel')).toContainText('$613.20')
  await expect(page.locator('.wheel')).toContainText('13.8%')
})

test('compare the portfolio to VOO by keyboard and touch', async ({ page }) => {
  await load(page)
  await btn(page, 'vs. VOO').click()
  await expect(page.locator('.account .valuation')).toHaveText('+4.55%')
  await expect(page.locator('.daily')).toContainText('VOO +3.43%')
  await btn(page, /^Dec 18 portfolio return/).press('ArrowLeft')
  await expect(page.locator('.account .valuation')).toHaveText('+2.55%')
  await expect(page.locator('.daily')).toContainText('VOO +1.93%')
  await page.keyboard.press('Home')
  await expect(page.locator('.account .valuation')).toHaveText('0.00%')
  await page.keyboard.press('End')
  await expect(page.locator('.account .valuation')).toHaveText('+4.55%')
  const strip = page.locator('.pricedates')
  const box = await strip.boundingBox()
  if (!box) throw new Error('Chart touch area unavailable')
  for (const [position, expected] of [
    [0.4, '−2.58%'],
    [0.8, '+2.55%'],
    [1, '+4.55%'],
  ] as const) {
    await strip.dispatchEvent('pointermove', {
      pointerType: 'touch',
      clientX: box.x + box.width * position,
      clientY: box.y + 10,
    })
    await expect(page.locator('.account .valuation')).toHaveText(expected)
  }
  await btn(page, 'Change').click()
  await capture(page, 'chart')
  await check(page)
  await btn(page, 'Value').click()
  await expect(page.locator('.account .valuation')).toHaveText('$100,000.00')
})
test('stock tiles carry the time window into the price calculation and the dial selects companies', async ({
  page,
}) => {
  await load(page)
  const rows = page.locator('.marketgrid button')
  await expect(rows).toHaveCount(8)
  await expect(rows.first()).toContainText('+10.73%')
  await rows.first().click()
  await expect(panel(page).locator('.equation')).toContainText('Dec 11 stake')
  await expect(panel(page).locator('.equation')).toContainText('10.73%')
  await btn(page, '1 day').click()
  await expect(panel(page).locator('.equation')).toContainText('+$369.90')
  await close(page)
  await btn(page, 'One day').click()
  await expect(rows.first()).toContainText('+2.50%')
  await expect(rows.locator('.movebar')).toHaveCount(8)
  await rows.first().click()
  await expect(panel(page).locator('.equation')).toContainText('Dec 17 stake')
  await close(page)
  await page.getByRole('link', { name: 'Ownership', exact: true }).click()
  await expect(page.locator('.exposures button')).toHaveCount(8)
  await page.getByLabel('Choose a company').selectOption('nflx')
  await expect(page.locator('.dest')).toContainText('$393.76')
  await expect(page.locator('.sourceside')).toContainText('$0.00')
  await page.locator('.dest').click()
  await expect(panel(page)).toContainText('Netflix')
})
test('position dial, fund portions and the headline estimate use the same position', async ({
  page,
}) => {
  await load(page, '/portfolio?company=amzn')
  const graph = page.locator('.ownership')
  await expect(graph.locator('.dest')).toContainText('$6,733.57')
  await expect(graph.locator('.position-dial > svg > path')).toHaveCount(3)
  await expect(graph.locator('.chartfoot')).toContainText('$2,733.57')
  const voo = graph.getByRole('button', { name: /Via VOO/ })
  await expect(voo).toContainText('$1,668.67')
  await voo.focus()
  await page.keyboard.press('Enter')
  await expect(voo).toHaveAttribute('aria-pressed', 'true')
  await expect(graph.locator('.chartfoot')).toContainText('VOO holds 3.708% in AMZN')
  await expect(graph.locator('.dest')).toContainText('$6,733.57')
  await page.keyboard.press('Enter')
  await btn(page, 'AMZN estimate').click()
  const f = panel(page).locator('.forecastbox')
  await expect(f.locator('.markpair strong').first()).toHaveText('+$29.63')
  await expect(f.locator('.storyrange')).toContainText('−$50.50 to +$119.18')
  await close(page)
  await page.getByLabel('Choose a company').selectOption('nflx')
  await expect(graph.locator('.position-dial > svg > path')).toHaveCount(2)
  await expect(graph.locator('.dest')).toContainText('$393.76')
  await expect(graph.locator('.chartfoot')).toContainText('$393.76')
  await page.getByLabel('Choose a company').selectOption('amzn')
  await btn(page, 'Edit numbers').click()
  await page.getByLabel('AMZN', { exact: true }).fill('0')
  await btn(page, 'Apply changes').click()
  await expect(graph.locator('.dest')).toContainText('$2,733.57')
  await btn(page, 'AMZN estimate').click()
  await expect(f.locator('.markpair strong').first()).toHaveText('+$12.03')
})

test('holdings, corporate exposure, fund contents and drilldown agree', async ({ page }) => {
  await load(page)
  await expect(page.locator('.cityhead')).toContainText('San Francisco')
  await expect(page.locator('footer')).toHaveCount(0)
  await expect(page.locator('body')).not.toContainText('Rishitha Muddana')
  await page.getByRole('link', { name: 'View holdings' }).click()
  await expect(page.locator('.invrows button')).toHaveCount(8)
  await expect(page.locator('.invrows button').last()).toBeInViewport()
  await expect(page.locator('.inventory')).toContainText('$100,000.00')
  await expect(page.locator('.account .daily')).toContainText('+$1,910.40')
  await btn(page, /^Dec 17 portfolio/).focus()
  await expect(page.locator('.account .valuation')).toHaveText('$98,089.60')
  await btn(page, /^Dec 18 portfolio/).focus()
  await expect(page.locator('.account .valuation')).toHaveText('$100,000.00')
  await check(page)
  await page.locator('.invrows button').first().click()
  await expect(panel(page).locator('.fundrows button')).toHaveCount(8)
  await expect(panel(page)).toContainText('$3,771.01')
  await panel(page).locator('.fundrows button').first().click()
  await expect(panel(page)).toContainText('$15,141.38')
  await btn(page, 'Back').click()
  await expect(panel(page)).toContainText('Vanguard 500')
  await close(page)
  await btn(page, 'Company exposure').click()
  await expect(page).toHaveURL(/\/portfolio\?view=exposure#positions$/)
  await expect(page.locator('.exposures button')).toHaveCount(8)
  await expect(page.locator('.balance')).toContainText('$57,462.79')
  await expect(page.locator('.balance')).toContainText('$42,537.21')
  await check(page)
  await page.locator('.exposures button').last().click()
  await expect(panel(page)).toContainText('All of it comes from shares inside the funds.')
  await close(page)
})
test('changing direct shares updates balances, fund amounts, the article and a what-if', async ({
  page,
}) => {
  await load(page, '/portfolio?view=exposure')
  await page.locator('.exposures button').first().click()
  await btn(page, '−20%').click()
  await expect(panel(page).locator('.sim')).toContainText('−$3,028.28')
  await panel(page).getByRole('button', { name: 'Edit numbers' }).click()
  await page.getByLabel('NVDA', { exact: true }).fill('0')
  await page.getByLabel('Other holdings').fill('1,100')
  await btn(page, 'Apply changes').click()
  await expect(panel(page)).toContainText('$7,141.38')
  await expect(panel(page)).toContainText('$93,100')
  await panel(page).locator('.related').click()
  await expect(panel(page).locator('.quickmath')).toContainText('$7,141.38')
  await panel(page).getByRole('button', { name: 'Edit numbers' }).click()
  await btn(page, 'Reset amounts').click()
  await btn(page, 'Apply changes').click()
  await expect(panel(page).locator('.quickmath')).toContainText('$15,141.38')
  await close(page)
  await expect(page.locator('.balance')).toContainText('$100,000.00')
})
test('all ten article panels connect facts to the relevant dollars, with source links', async ({
  page,
}) => {
  await load(page)
  await btn(page, 'Read story').click()
  await expect(panel(page).locator('.costline')).toHaveCount(6)
  await expect(panel(page)).toContainText('+$141.46')
  await check(page)
  await close(page)
  await page.locator('.compactnews .storytile').first().click()
  await expect(panel(page)).toContainText('after Friday’s close')
  await panel(page).locator('.manualmove summary').click()
  await panel(page).getByRole('slider').press('Home')
  await expect(panel(page).locator('.sim')).toContainText('−$3,028.28')
  await btn(page, 'Trace the shares').click()
  await expect(panel(page).locator('.equation')).toContainText('+$369.90')
  await close(page)
  await page.getByRole('link', { name: 'All stories' }).click()
  const cards = page.locator('.allnews .storytile')
  await expect(cards).toHaveCount(10)
  await check(page)
  for (let i = 0; i < 10; i++) {
    await cards.nth(i).click()
    await expect(panel(page).getByRole('link', { name: /Read the original/ })).toHaveAttribute(
      'href',
      /^https:/,
    )
    await expect(panel(page).locator('.quickmath')).toBeVisible()
    await close(page)
  }
  await btn(page, 'Local costs').click()
  await expect(cards).toHaveCount(2)
  await cards.first().click()
  await expect(panel(page)).toContainText('−$3.32')
  await close(page)
  await btn(page, 'Companies').click()
  await expect(cards).toHaveCount(8)
  await btn(page, 'All').click()
  await expect(cards).toHaveCount(10)
})
test('newer publisher items appear on the dashboard, unavailable feeds leave curated articles intact', async ({
  page,
}) => {
  await page.route('**/api/stories', (route) =>
    route.fulfill({
      json: {
        available: 1,
        checkedAt: '2026-12-21T12:00:00Z',
        items: [
          {
            id: 'apple',
            stock: 'aapl',
            publisher: 'Apple',
            date: '2026-12-21',
            url: 'https://www.apple.com/newsroom/',
            title: 'Publisher update',
          },
        ],
      },
    }),
  )
  await load(page)
  await expect(page.locator('.fresh')).toContainText('Publisher update')
  await page.locator('.fresh button').click()
  await expect(panel(page)).toContainText('$12,941.24')
  await close(page)
  await page.route('**/api/stories', (route) => route.abort())
  await load(page, '/stories')
  await expect(page.locator('.wire')).toContainText('unavailable')
  await expect(page.locator('.allnews button')).toHaveCount(10)
})
test('validation and privacy across internal links, export and reload', async ({ page, context }) => {
  const records: string[] = []
  page.on('request', (r) => records.push(r.url() + r.postData() + JSON.stringify(r.headers())))
  await load(page, '/explore')
  await btn(page, 'Start blank').click()
  const input = page.getByLabel('Groceries', { exact: true })
  for (const x of ['1.111', '-234', '100000001', '1e12']) {
    await input.fill(x)
    await expect(btn(page, 'Apply changes')).toBeDisabled()
  }
  await input.fill('746382.56')
  await btn(page, 'Apply changes').click()
  await expect(page.locator('.budget .figure')).toHaveText('+$16,420.42')
  await expect(page.locator('.account .valuation')).toHaveText('$0.00')
  await page.getByRole('link', { name: 'Sources', exact: true }).click()
  await page.locator('.localseries a').filter({ hasText: 'Groceries' }).click()
  await expect(panel(page)).toContainText('$746,382.56')
  await close(page)
  const download = page.waitForEvent('download')
  await btn(page, 'Export CSV').click()
  const file = await download
  const csv = await readFile(await file.path(), 'utf-8')
  expect(csv).toContain('746382.56')
  expect(csv.split('\r\n')).toHaveLength(15)
  expect(
    JSON.stringify([
      page.url(),
      records,
      await context.storageState({ indexedDB: true }),
      await page.evaluate(() => JSON.stringify(sessionStorage)),
    ]),
  ).not.toMatch(/746382|746,382/)
  await page.reload()
  await expect(page.locator('.budget .figure')).toHaveText('+$141.46')
})
test('report filters, sort order and a historical topic link', async ({ page }) => {
  await load(page)
  await btn(page, /Investments 8/).click()
  await expect(page.locator('.report')).toHaveCount(8)
  await btn(page, 'Sort impact within each period').click()
  await expect(page.locator('.report').first()).toContainText('NVIDIA')
  await btn(page, 'Sort impact within each period').click()
  await expect(page.locator('.report').first()).toContainText('Netflix')
  await btn(page, /Living costs 6/).click()
  await expect(page.locator('.report')).toHaveCount(6)
  await btn(page, 'All 14').click()
  await btn(page, 'Sort reports by date').click()
  await expect(page.locator('.report').first()).toContainText('NVIDIA')
  await load(page, storyUrl(seed, 'sea', { profile: 'maya', chapter: 'recap' }))
  await expect(panel(page)).toContainText('grocery prices')
  await expect(page).toHaveURL(/report=groceries$/)
})
test('the lead story follows changes to spending, even with a blank budget', async ({ page }) => {
  await load(page)
  await btn(page, 'Edit numbers').click()
  await btn(page, 'Start blank').click()
  await btn(page, 'Apply changes').click()
  await expect(page.locator('.citystats')).toContainText('Enter your monthly expenses')
  await btn(page, 'Add expenses').click()
  await page.getByLabel('Gasoline', { exact: true }).fill('200')
  await btn(page, 'Apply changes').click()
  await expect(page.locator('.citystats p')).toContainText('$200 for gasoline')
  await expect(page.locator('.citystats')).not.toContainText('rent')
  await expect(page.locator('.budget .figure')).toHaveText('+$44.40')
  await btn(page, 'View breakdown').click()
  await expect(panel(page).locator('.ledger')).toContainText('$244.40')
})

test('trace both stories to their inputs, calculations and editable results', async ({ page }) => {
  await load(page, '/method')
  const flow = page.locator('.storyflow')
  await expect(page.locator('body')).not.toContainText('Rishitha Muddana')
  await expect(page.locator('.mechanics').first()).toContainText('Does AI estimate the impact?')
  await expect(flow).toContainText('Associated Press')
  await expect(flow.locator('.flowresult')).toContainText('$15,141.38')
  await expect(flow.locator('.flowresult')).toContainText('15.14%')
  await expect(flow.locator('.flowresult')).toContainText('+$63.59')
  await expect(flow.locator('.flowinput a')).toHaveAttribute('href', '/sources')
  await btn(page, /Senate backs/).click()
  await expect(panel(page).locator('.quickmath')).toContainText('$15,141.38')
  await close(page)
  await btn(page, /Your portfolio/).click()
  await page.getByLabel('NVDA', { exact: true }).fill('0')
  await btn(page, 'Apply changes').click()
  await expect(flow.locator('.flowresult')).toContainText('$7,141.38')
  await flow.locator('.flowresult').click()
  await expect(panel(page)).toContainText('$7,141.38')
  await close(page)
  await btn(page, 'Local prices').click()
  await expect(flow).toContainText('Mission Local')
  await expect(flow.locator('dd')).toHaveCount(6)
  await expect(flow.locator('.flowresult')).toContainText('+$141.46')
  await check(page)
  await btn(page, /Your monthly budget/).click()
  await page.getByLabel('Rent', { exact: true }).fill('0')
  await btn(page, 'Apply changes').click()
  await expect(flow.locator('.flowresult')).toContainText('+$68.66')
  await flow.locator('.flowresult').click()
  await expect(panel(page).locator('.ledger')).toContainText('+$68.66')
  await close(page)
  await btn(page, 'Company news').click()
  await expect(flow.locator('.flowresult')).toContainText('$7,141.38')
})

test('source links, correction replay, and accessibility on secondary pages', async ({ page }) => {
  await load(page, '/sources')
  await expect(page.locator('.resource a.external')).toHaveCount(27)
  await expect(page.locator('#model a.external')).toHaveCount(2)
  await check(page)
  await page.getByRole('link', { name: 'How it works', exact: true }).click()
  await expect(page.locator('.proof')).toContainText('$4,649.24')
  await btn(page, 'Apply correction').click()
  await expect(page.locator('.replay')).toContainText('$410.00')
  await btn(page, 'Replay correction').click()
  await expect(page.locator('.replay')).toContainText('0 financial rows')
  await check(page)
  await load(page, '/sources/vug-2512')
  await expect(page.getByRole('link', { name: /Open original/ })).toHaveAttribute(
    'href',
    seed.sources[1].url,
  )
})
test('HTTP • exact results, caching, missing pages and invalid parameters', async ({ request }) => {
  const endpoint = '/api/v1/editions/' + seed.id
  const res = await request.get(endpoint + '/examples/maya/amazon-fy2025')
  expect((await res.json()).knownExposureUsd).toBe('4134.8773491704')
  expect(
    (
      await request.get(endpoint + '/examples/maya/amazon-fy2025', {
        headers: { 'If-None-Match': res.headers().etag },
      })
    ).status(),
  ).toBe(304)
  for (const route of [
    endpoint,
    endpoint + '/events/amazon-fy2025',
    '/api/v1/editions/latest',
    '/api/v1/sources/voo-2512',
    '/api/v1/status',
  ])
    expect((await request.get(route)).status()).toBe(200)
  expect((await request.post(endpoint)).status()).toBe(405)
  expect((await request.get(endpoint + '?salary=unknown')).status()).toBe(400)
  for (const path of [
    '/story/x/missing',
    storyUrl(seed, 'amzn') + '?shock=100&shock=200',
    '/sources/missing',
  ])
    expect((await request.get(path)).status()).toBe(404)
  const facts = await (await request.get('/api/v1/dashboard')).json()
  expect(Object.keys(facts.companies).length + Object.keys(facts.prices.categories).length).toBe(
    topics.length,
  )
  expect(Object.keys(facts.prices.regions)).toEqual(['San Francisco'])
  expect((await request.get('/api/v1/dashboard?rent=1')).status()).toBe(400)
  expect((await request.get('/api/stories?rent=1')).status()).toBe(400)
})
for (const width of [320, 390, 720, 860, 900, 1024, 1440]) {
  test('responsive views at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 700 ? 844 : 900 })
    await load(page)
    await fit(page)
    await capture(page, 'dashboard')
    await btn(page, 'vs. VOO').click()
    await fit(page)
    await btn(page, 'Value').click()
    await btn(page, 'Change').click()
    await fit(page)
    await btn(page, 'Spending').click()
    await btn(page, 'Show cost of living breakdown').click()
    await fit(page)
    await close(page)
    await btn(page, 'Read story').click()
    await fit(page)
    await capture(page, 'funds')
    await close(page)
    await btn(page, /^Groceries /).click()
    await fit(page)
    await capture(page, 'budget')
    await close(page)
    await page.locator('.marketgrid button').last().click()
    await fit(page)
    await capture(page, 'investments')
    await close(page)
    await btn(page, 'Edit numbers').click()
    await fit(page)
    await btn(page, 'Start blank').click()
    await btn(page, 'Apply changes').click()
    await fit(page)
    await expect(page.locator('.budget .figure')).toHaveText('$0.00')
    await page.getByRole('link', { name: 'View holdings' }).click()
    await expect(page.locator('.invrows button')).toHaveCount(0)
    await btn(page, 'Edit holdings').click()
    await btn(page, 'Reset amounts').click()
    await btn(page, 'Apply changes').click()
    await expect(page.locator('.invrows button').first()).toBeInViewport()
    await fit(page)
    await capture(page, 'holdings')
    await page.locator('.invrows button').first().click()
    await fit(page)
    await close(page)
    await btn(page, 'Company exposure').click()
    await fit(page)
    await load(page, '/stories')
    await fit(page)
    await page.locator('.allnews button').first().click()
    await fit(page)
    await close(page)
    await load(page, '/sources')
    await fit(page)
    await load(page, '/method')
    await fit(page)
    await expect(page.locator('.flowthumb img')).toHaveCount(2)
    for (const image of await page.locator('.flowthumb img').all()) {
      await expect(image).toHaveJSProperty('complete', true)
      expect(await image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0)
    }
    await expect(page.locator('.flowthumb img[data-active=true]')).toHaveCSS('opacity', '1')
    await capture(page, 'method')
    await btn(page, 'Local prices').click()
    await fit(page)
    await expect(page.locator('.flowthumb img[data-active=true]')).toHaveCSS('opacity', '1')
    await capture(page, 'local')
  })
}

test('large balances and a negative monthly change at 320 pixels', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 })
  await load(page)

  await btn(page, 'Edit numbers').click()
  await btn(page, 'Start blank').click()
  for (const id of ['Health care', 'VOO', 'VUG', 'NVDA', 'AMZN', 'AAPL', 'MSFT', 'Other holdings']) {
    await page.getByLabel(id, { exact: true }).fill('100000000')
  }
  await btn(page, 'Apply changes').click()
  await expect(page.locator('.budget .figure')).toHaveText('−$400,000.00')
  await fit(page)
  await capture(page, 'large')
  await btn(page, 'View breakdown').click()
  await fit(page)
  await close(page)
  await btn(page, /^Health care /).click()
  await fit(page)
  await close(page)
  await page.getByRole('link', { name: 'How it works', exact: true }).click()
  await expect(page.locator('.proof')).toContainText('$100,000,000')
  await fit(page)
  await btn(page, 'Local prices').click()
  await expect(page.locator('.flowresult')).toContainText('−$400,000.00')
  await fit(page)
})

test('Amazon model, range, chart, recorded outcome and holdings stay distinct', async ({ page }) => {
  await load(page)
  const card = page.locator('.compactnews .storytile').filter({ hasText: 'Fire TV' })
  await expect(card).toContainText('Dec 18 · Model estimate')
  await expect(card).toContainText('+$29.63')
  await expect(card).toContainText('17 of 30')
  await btn(page, 'Range').click()
  await expect(card).toContainText('−0.75%')
  await expect(card).toContainText('+1.77%')
  await expect(card).toContainText('−$50.50')
  await btn(page, 'Next stories').click()
  await expect(card).toHaveCount(0)
  await btn(page, 'Previous stories').click()
  await btn(page, 'Estimate').click()
  await card.click()
  const p = panel(page)
  await expect(p.locator('.markpair')).toContainText('+0.44%')
  await expect(p.locator('.actualmove')).toContainText('+1.91%')
  await expect(p.locator('.outcomes button')).toHaveCount(30)
  await expect(p.getByRole('slider')).toHaveCount(0)
  await p.locator('.manualmove summary').click()
  await p.locator('.rangechoices button').first().click()
  await expect(p.locator('.sim')).toContainText('−$50.50')
  await p.locator('.rangechoices button').last().click()
  await expect(p.locator('.sim')).toContainText('+$119.18')
  await expect(p.locator('.markpair')).toContainText('+$29.63')
  const bars = p.locator('.outcomes button')
  await bars.first().focus()
  await page.keyboard.press('ArrowRight')
  await expect(bars.nth(1)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(p.getByRole('slider')).toHaveValue(/^-\d/)
  await p.locator('.methodnotes summary').first().click()
  await expect(p.locator('.signalcounts')).toContainText('streaming')
  await expect(p.locator('.methodnotes')).toContainText('51.6%')
  await p.locator('.methodnotes summary').nth(1).click()
  await expect(p.locator('.methodnotes tbody tr')).toHaveCount(30)
  await check(page)
  await close(page)
  await btn(page, 'Edit numbers').click()
  await page.getByLabel('AMZN', { exact: true }).fill('0')
  await btn(page, 'Apply changes').click()
  await expect(card).toContainText('+$12.03')
  await expect(card).toContainText('+0.44%')
})
test('a pasted headline is scored locally and poor matches abstain', async ({ page }) => {
  const transmitted: string[] = []
  page.on('request', (r) => transmitted.push(r.url() + (r.postData() ?? '')))
  await load(page, '/stories')
  await btn(page, 'Try a headline').click()
  await expect(page.locator('.markpair')).toContainText('+0.44%')
  const box = page.getByRole('textbox', { name: 'Headline', exact: true })
  await box.fill('Amazon AWS cloud partnership expands unique987654')
  await btn(page, 'Analyze headline').click()
  await expect(page.locator('.markpair')).toContainText('+0.14%')
  await expect(page.locator('.submitted')).toContainText('unique987654')
  await check(page)
  await box.fill('Publisher update')
  await btn(page, 'Analyze headline').click()
  await expect(page.locator('.forecastbox')).toContainText('No estimate')
  await expect(page.locator('.markpair')).toHaveCount(0)
  await page.locator('.manualmove summary').click()
  await page.getByRole('slider').press('End')
  await expect(page.locator('.sim')).toContainText('+$1,346.71')
  await page.getByRole('combobox', { name: 'Company', exact: true }).selectOption('meta')
  await expect(box).toHaveValue('Publisher update')
  await box.fill('Amazon expands cloud capacity')
  await expect(btn(page, 'Analyze headline')).toBeDisabled()
  await box.fill('Meta expands its lineup of AI glasses')
  await btn(page, 'Analyze headline').click()
  await expect(page.locator('.markpair')).toContainText('−0.15%')
  expect(transmitted.join(' ')).not.toContain('unique987654')
})
test('a new headline from the Amazon feed gets its own analysis', async ({ page }) => {
  await page.route('**/api/stories', (r) =>
    r.fulfill({
      json: {
        available: 1,
        total: 9,
        items: [
          {
            id: 'press',
            title: 'Amazon AWS cloud partnership expands',
            publisher: 'Amazon',
            date: '2026-12-21',
            stock: 'amzn',
            url: 'https://www.aboutamazon.com/news/',
          },
        ],
        checkedAt: '2026-12-21T15:22:00Z',
      },
    }),
  )
  await load(page)
  await expect(page.locator('.fresh button')).toContainText('+0.14%')
  await page.locator('.fresh button').click()
  await expect(panel(page).locator('.markpair')).toContainText('+$9.43')
  await btn(page, 'Trace the shares').click()
  await expect(panel(page).locator('.related')).toContainText('cloud partnership')
  await expect(panel(page).getByRole('slider')).toHaveValue('0.14')
  await panel(page).locator('.related').click()
  await expect(panel(page).locator('.markpair')).toContainText('+$9.43')
  await expect(panel(page)).not.toContainText('Fire TV')
  await expect(panel(page).locator('.actualmove')).toHaveCount(0)
  await close(page)
  await load(page, '/stories')
  await page.locator('.wireitem button').click()
  await expect(panel(page).locator('.markpair')).toContainText('+0.14%')
})
test('model controls, evidence table and range fit a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await load(page)
  await btn(page, 'Range').click()
  await fit(page)
  await page.locator('.compactnews .storytile').nth(1).click()
  await panel(page).locator('.methodnotes summary').first().click()
  await panel(page).locator('.methodnotes summary').last().click()
  await fit(page)
  await close(page)
  await load(page, '/stories')
  await btn(page, 'Try a headline').click()
  await page
    .getByRole('textbox', { name: 'Headline', exact: true })
    .fill('a'.repeat(300) + ' AWS cloud project')
  await btn(page, 'Analyze headline').click()
  await fit(page)
})

test('direct stock story links lead with a visible estimate and open no manual scenario', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 })
  for (const [symbol, rate, amount] of [
    ['amzn', '+0.44%', '+$29.63'],
    ['meta', '−0.15%', '−$6.97'],
  ]) {
    await load(page, '/stories?story=' + symbol)
    const dialog = panel(page)
    await expect(dialog.locator('.markpair')).toBeInViewport({ ratio: 1 })
    await expect(dialog.locator('.markpair')).toContainText(rate)
    await expect(dialog.locator('.markpair')).toContainText(amount)
    await expect(dialog.getByRole('slider')).toHaveCount(0)
    await expect(dialog).not.toContainText('−5%')
    await expect(dialog.locator('.forecastbox')).toContainText('Low confidence')
    await btn(page, 'Trace the shares').click()
    await expect(panel(page).locator('.sim')).toContainText(amount)
    await panel(page).getByRole('slider').press('Home')
    await btn(page, 'Reset').click()
    await expect(panel(page).locator('.sim')).toContainText(rate)
    await close(page)
    await expect(page).toHaveURL(/\/stories$/)
  }
})

test('going back closes the side panel too', async ({ page }) => {
  await load(page)
  await page.getByRole('navigation').getByRole('link', { name: 'Portfolio' }).click()
  await page.waitForURL('**/portfolio')
  await page.locator('.invrows button').first().click()
  await expect(panel(page)).toHaveCount(1)
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Portfolio', exact: true, level: 1 })).toHaveCount(0)
  await expect(panel(page)).toHaveCount(0)
})
