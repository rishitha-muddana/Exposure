/** Set only for the static copy on GitHub Pages, for example /Exposure. */
export const base = process.env.NEXT_PUBLIC_BASE_PATH ?? ''
/** The static copy has no server, so it reads the headlines saved when it was published. */
export const pressUrl = base ? base + '/stories.json' : '/api/stories'

const timeZone = 'America/Los_Angeles'
export function calendar(now = new Date()) {
  return {
    today: new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now),
    date: new Intl.DateTimeFormat('en-US', { timeZone, dateStyle: 'full' }).format(now),
  }
}
