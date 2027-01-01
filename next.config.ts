import type { NextConfig } from 'next'

export default {
  poweredByHeader: false,
  serverExternalPackages: ['@react-pdf/renderer', 'sharp'],
  outputFileTracingIncludes: { '/**': ['./assets/fonturi/*', './public/*.png'] },
  experimental: { serverActions: { bodySizeLimit: '8mb' } },
  headers: async () => [{
    source: '/:path*',
    headers: [
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'same-origin' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
    ],
  }],
} satisfies NextConfig
