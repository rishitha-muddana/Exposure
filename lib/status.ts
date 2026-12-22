export type Status = {
  mode: 'packaged' | 'postgres'
  latest: string
  cutoff: string
  fallback: boolean
  checked: string | null
  stale: boolean
  editions: { id: string; cutoff: string }[]
  notices: { id: string; state: string; reason: string; replacement: string }[]
  ages: { id: string; days: number; old: boolean }[]
}
