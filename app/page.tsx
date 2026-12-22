import { Dashboard } from '@/components/dashboard'

const timeZone = 'America/Los_Angeles'

export default function Page() {
  const now = new Date()
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
  const date = new Intl.DateTimeFormat('en-US', { timeZone, dateStyle: 'full' }).format(now)
  return <Dashboard date={date} today={today} />
}
