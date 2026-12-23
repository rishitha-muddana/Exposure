import { Dashboard } from '@/components/dashboard'
import { calendar } from '@/lib/site'

export default function Page() {
  return <Dashboard {...calendar()} />
}
