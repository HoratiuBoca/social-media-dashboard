import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { cookies } from 'next/headers'
import './globals.css'

const outfit = localFont({
  variable: '--font-outfit',
  src: [
    { path: '../../assets/fonturi/Outfit-400.ttf', weight: '400' },
    { path: '../../assets/fonturi/Outfit-500.ttf', weight: '500' },
    { path: '../../assets/fonturi/Outfit-600.ttf', weight: '600' },
  ],
})
export const metadata: Metadata = { title: { default: 'Marmorex ERP', template: '%s · Marmorex ERP' } }
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0a0a0a' }

export default async function Radacina({ children }: { children: React.ReactNode }) {
  const tema = (await cookies()).get('tema')?.value === 'luminos' ? 'luminos' : 'inchis'
  return <html lang="ro" data-tema={tema} className={outfit.variable}><body>{children}</body></html>
}
