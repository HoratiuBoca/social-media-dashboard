import type { Metadata } from 'next'
import { cereUtilizator } from '@/lib/sesiune'
import { Cauta } from './Cauta'

export const metadata: Metadata = { title: 'Scanează' }
export default async function Scaneaza() {
  await cereUtilizator()
  return <div className="mx-auto max-w-md"><h1 className="mb-8">Scanează eticheta</h1><Cauta /></div>
}
