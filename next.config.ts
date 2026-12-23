import type { NextConfig } from 'next'
async function headers() {
  return [
    {
      source: '/:path*',
      headers: [
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
      ],
    },
  ]
}
/** Set only when building the static copy for GitHub Pages. */
const pages = process.env.NEXT_PUBLIC_BASE_PATH
const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  serverExternalPackages: ['postgres'],
  ...(pages ? { output: 'export', basePath: pages, images: { unoptimized: true } } : { headers }),
}
export default config
