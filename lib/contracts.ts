import { z } from 'zod'
import raw from '../data/edition.json'
export const symbols = {
  amzn: 'Amazon',
  msft: 'Microsoft',
  sea: 'Seattle',
  voo: 'Vanguard 500 Index Fund',
  vug: 'Vanguard Growth Index Fund',
  other: 'Other investments',
}
export const registry = {
  amzn: { isin: 'US0231351067', cik: '0001018724', name: 'Amazon.com, Inc.' },
  msft: { isin: 'US5949181045', cik: '0000789019', name: 'Microsoft Corporation' },
  voo: { series: 'S000002839', shareClass: 'C000092055' },
  vug: { series: 'S000002842', shareClass: 'C000007786' },
}
export const id = z.string().regex(/^[a-z][a-z0-9-]{0,79}$/)
const decimal = z.string().regex(/^-?\d{1,15}(\.\d{1,18})?$/)
const issuer = z.enum(['amzn', 'msft'])
const key = z.enum(['amzn', 'msft', 'sea'])
const fund = z.enum(['voo', 'vug'])
const day = z.iso.date()
export const sourceSchema = z.strictObject({
  id,
  key: id,
  title: z.string().max(180),
  publisher: z.string().max(80),
  kind: z.enum(['N-PORT', '10-K', 'Earnings release', 'CPI-U']),
  url: z.url({
    protocol: /^https$/,
    hostname: /^(www\.sec\.gov|www\.bls\.gov|ir\.aboutamazon\.com|www\.microsoft\.com)$/,
  }),
  accession: z
    .string()
    .regex(/^\d{10}-\d\d-\d{6}$/)
    .optional(),
  locator: z.string().max(300),
  period: day,
  published: day,
  retrieved: day.optional(),
  revision: z.string().max(70),
  origin: z.enum(['curated', 'adapter']),
  supersedes: id.optional(),
})
export const weightSchema = z.strictObject({
  id,
  fund,
  issuer,
  instrument: z.string(),
  pct: decimal,
  source: id,
  scope: z.literal('long_common_equity'),
  unit: z.literal('percent'),
})
const metric = z.strictObject({
  id: z.enum(['awsSales', 'sales', 'awsIncome', 'income', 'revenue', 'growth', 'operating', 'food']),
  value: decimal,
  unit: z.enum(['usd_millions', 'usd_billions', 'percent']),
  source: id,
  start: day,
})
const eventSchema = z.strictObject({
  id,
  key,
  source: id,
  metrics: z.array(metric.shape.id),
  mode: z.enum(['template', 'checked']),
  variant: z.union([z.literal(0), z.literal(1)]),
})
export const bundleSchema = z.strictObject({
  id,
  cutoff: day,
  prepared: day,
  version: z.literal('exposure-v1'),
  adapter: z.string(),
  editorial: z.string(),
  sources: z.array(sourceSchema),
  weights: z.array(weightSchema),
  metrics: z.array(metric),
  events: z.array(eventSchema),
})
export type Bundle = z.infer<typeof bundleSchema>
export type Source = z.infer<typeof sourceSchema>
export type Weight = z.infer<typeof weightSchema>
export type EventItem = z.infer<typeof eventSchema>
export type Key = EventItem['key']
export type Issuer = Weight['issuer']
export const seed = bundleSchema.parse(raw)
export const sampleIds = ['maya', 'jordan', 'sam'] as const
export type Sample = (typeof sampleIds)[number]
export const names = { maya: 'Maya', jordan: 'Jordan', sam: 'Sam', local: 'You' }
export const metro = 'seattle-tacoma-bellevue'
const cents = z
  .string()
  .regex(/^(0|[1-9]\d{0,10})$/)
  .refine((v) => BigInt(v) <= 10000000000n)
const position = z.strictObject({ id, asset: z.enum(['voo', 'vug', 'msft', 'amzn', 'other']), cents })
export const household = z
  .strictObject({
    id: z.enum([...sampleIds, 'local']),
    positions: z.array(position).max(40),
    job: z.enum(['amzn', 'msft', 'none', 'other']),
    metro: z.enum([metro, 'other', 'undisclosed']),
    salary: cents.optional(),
    grant: cents.optional(),
    grocery: cents.optional(),
    subscription: cents.optional(),
  })
  .refine((p) => new Set(p.positions.map((r) => r.id)).size === p.positions.length)
export type Profile = z.infer<typeof household>
export type Position = Profile['positions'][number]
export const samples: Record<Sample, Profile> = {
  maya: {
    id: 'maya',
    job: 'amzn',
    salary: '14400000',
    grant: '1800000',
    grocery: '60000',
    subscription: '1500',
    metro,
    positions: [
      { id: 'maya-1', asset: 'voo', cents: '6000000' },
      { id: 'maya-2', asset: 'vug', cents: '4000000' },
    ],
  },
  jordan: {
    id: 'jordan',
    job: 'msft',
    salary: '13200000',
    grant: '1000000',
    grocery: '45000',
    metro: 'other',
    positions: [
      { id: 'jordan-1', asset: 'amzn', cents: '1200000' },
      { id: 'jordan-2', asset: 'msft', cents: '800000' },
      { id: 'jordan-3', asset: 'voo', cents: '4000000' },
      { id: 'jordan-4', asset: 'vug', cents: '2000000' },
    ],
  },
  sam: { id: 'sam', job: 'other', grocery: '40000', metro, positions: [] },
}
export const source = (b: Bundle, id: string) => b.sources.find((s) => s.id === id)!
export const eventFor = (b: Bundle, k: Key) => b.events.find((e) => e.key === k)!
export const date = (s: string, short = false) =>
  new Date(s + 'T00:00:00Z').toLocaleDateString('en-US', {
    month: short ? 'short' : 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
export const vintage = (b: Bundle) => date(b.cutoff)
