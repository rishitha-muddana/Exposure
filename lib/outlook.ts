import matrix from '@/data/outlook.json'
import test from '@/data/outlook-validation.json'
import { predict, type Model } from './outlook-model'
import { type Holding, type Stock, sessions, quotes, pct } from './dashboard'
import { D } from './engine'

export const validation = {
  ...test,
  accuracy: pct((test.hits * 100) / test.n, 1, false),
  baseline: pct((test.up * 100) / test.n, 1, false),
}
export const outlook = (stock: Stock, title: string) => predict(matrix as Model, stock, title)
export const impact = (r: Holding, move: number) => r.base.mul(move).div(100)

// Only compare a complete close-to-close interval inside the recorded window.
export function observed(stock: Stock, publication: string) {
  const i = sessions.findIndex((date) => date > publication)
  if (i < 1) return null
  const [from, to] = quotes[stock].slice(i - 1, i + 1)
  return {
    from,
    to,
    date: sessions[i],
    start: sessions[i - 1],
    move: new D(to).minus(from).div(from).mul(100),
  }
}
