import { SaxesParser } from 'saxes'
import { type PressItem, pressDay } from '../stories'
import type { Stock } from '../dashboard'

// No user-provided URL, search term, balance or account identifier enters this request.
export const feeds = [
  ['aapl', 'Apple', 'https://www.apple.com/newsroom/rss-feed.rss'],
  ['nvda', 'NVIDIA', 'https://blogs.nvidia.com/feed/'],
  ['msft', 'Microsoft', 'https://blogs.microsoft.com/feed/'],
  ['meta', 'Meta', 'https://about.fb.com/news/feed/'],
  [null, 'Mission Local', 'https://missionlocal.org/feed/'],
  ['amzn', 'Amazon', 'https://www.aboutamazon.com/rss/feed.rss'],
  ['tsla', 'TechCrunch', 'https://techcrunch.com/tag/tesla/feed/'],
  ['nflx', 'TechCrunch', 'https://techcrunch.com/tag/netflix/feed/'],
  ['avgo', 'TechCrunch', 'https://techcrunch.com/tag/broadcom/feed/'],
] as const
export function parsePress(
  xml: string,
  feed: readonly [Stock | null, string, string],
  now = Date.now(),
) {
  if (xml.length > 1000000 || /<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error('Unexpected feed format')
  const [stock, publisher, endpoint] = feed
  const parser = new SaxesParser()
  const out: PressItem[] = []
  let item: Record<string, string> | null = null,
    field = ''
  const stack: string[] = []
  parser.on('opentag', (tag) => {
    stack.push(tag.name)
    if (['item', 'entry'].includes(tag.name)) item = {}
    if (!item || !['entry', 'item'].includes(stack.at(-2) ?? '')) return
    field = tag.name
    if (
      field === 'link' &&
      tag.attributes.href &&
      (!tag.attributes.rel || tag.attributes.rel === 'alternate')
    )
      item.link = String(tag.attributes.href)
  })
  function add(value: string) {
    if (item && ['title', 'pubDate', 'updated', 'published', 'link'].includes(field))
      item[field] = (item[field] || '') + value
  }
  parser.on('text', add)
  parser.on('cdata', add)
  parser.on('closetag', (tag) => {
    stack.pop()
    if (tag.name === field) field = ''
    if (!item || !['entry', 'item'].includes(tag.name)) return
    const entry = item
    item = null
    const title = entry.title?.replace(/\s+/g, ' ').trim()
    const ms = Date.parse(entry.pubDate || entry.published || entry.updated)
    if (
      !title ||
      title.length > 180 ||
      /[<>]/.test(title) ||
      !Number.isFinite(ms) ||
      ms > now ||
      ms < now - 30 * 86400000 ||
      !entry.link
    )
      return
    let url: URL
    try {
      url = new URL(entry.link.trim())
    } catch {
      return
    }
    if (url.origin !== new URL(endpoint).origin || url.username || url.password) return
    if (
      !stock &&
      !/\b(rents?|housing|prices?|bills?|transit fares?|costs?|grocery|groceries|gasoline)\b/i.test(
        title,
      )
    )
      return
    // Tag feeds can include a company mentioned only in the full text.
    if (publisher === 'TechCrunch' && !title.toLowerCase().includes(endpoint.split('/')[4])) return
    if (
      stock &&
      /^(?:how to (?:watch|shop|buy)|watch the |shop deals|still shopping|best deals)/i.test(title)
    )
      return
    if (!out.some((s) => s.url === url.href))
      out.push({
        stock,
        id: url.href,
        publisher,
        url: url.href,
        title,
        date: pressDay(new Date(ms).toISOString()),
      })
  })
  parser.write(xml).close()
  return out.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4)
}
async function read(feed: (typeof feeds)[number]) {
  const response = await fetch(feed[2], {
    redirect: 'error',
    signal: AbortSignal.timeout(4500),
    cache: 'no-store',
    headers: {
      'user-agent': 'Exposure/1.0 (RSS feed reader)',
      accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml',
    },
  })
  if (!response.ok || !response.body) throw Error('Feed unavailable')
  const stream = response.body.getReader(),
    decoder = new TextDecoder()
  let xml = '',
    size = 0
  try {
    while (true) {
      const { value, done } = await stream.read()
      if (done) break
      size += value.byteLength
      if (size > 1000000) throw Error('Feed too large')
      xml += decoder.decode(value, { stream: true })
    }
  } finally {
    await stream.cancel()
  }
  return parsePress(xml + decoder.decode(), feed)
}
export async function fetchPress() {
  const replies = await Promise.allSettled(feeds.map(read))
  const items = replies
    .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
    .sort((a, b) => b.date.localeCompare(a.date))
  return {
    items,
    total: feeds.length,
    checkedAt: new Date().toISOString(),
    available: replies.filter((r) => r.status === 'fulfilled').length,
  }
}
