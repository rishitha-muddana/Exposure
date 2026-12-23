import './dashboard.css'
import './bay.css'
import './briefing.css'
import './outlook.css'
import { Inspector } from '@/components/inspector'
import { Workspace } from '@/components/workspace'
import { base } from '@/lib/site'
import { Suspense } from 'react'
import { connection } from 'next/server'
import type { Metadata } from 'next'
const url = process.env.PUBLIC_SITE_URL
export const metadata: Metadata = {
  authors: [{ name: 'Rishitha Muddana' }],
  title: { default: 'Exposure · Impact dashboard', template: '%s · Exposure' },
  description:
    'Measure how local prices affect your budget and follow company news through the funds and stocks you own.',
  ...(url && /^https:\/\/[a-z0-9.-]+$/i.test(url)
    ? {
        metadataBase: new URL(url),
        openGraph: {
          images: [
            {
              url: base + '/dashboard.png',
              width: 1440,
              height: 900,
              alt: 'Exposure dashboard for local prices and portfolio holdings',
            },
          ],
        },
      }
    : {}),
}
export default async function Layout({ children }: { children: React.ReactNode }) {
  if (!base) await connection()
  const app = (
    <Workspace>
      {children}
      <Inspector />
    </Workspace>
  )
  return (
    <html lang="en">
      {/* A static build needs a boundary around anything that reads the address. */}
      <body>{base ? <Suspense>{app}</Suspense> : app}</body>
    </html>
  )
}
