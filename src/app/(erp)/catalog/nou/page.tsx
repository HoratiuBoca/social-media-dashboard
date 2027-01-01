import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { poate } from '@/lib/drepturi'
import { cereUtilizator } from '@/lib/sesiune'
import { listaProduse } from '@/servicii/catalog'
import { FormProdus } from '../FormProdus'

export const metadata: Metadata = { title: 'Adaugă în catalog' }
export default async function ProdusNou() {
  const u = await cereUtilizator()
  if (!poate(u.rol, 'catalog')) notFound()
  return <div className="max-w-3xl"><h1>Adaugă în catalog</h1><div className="mt-10"><FormProdus categorii={[...new Set((await listaProduse()).map((p) => p.categorie))]} /></div></div>
}
