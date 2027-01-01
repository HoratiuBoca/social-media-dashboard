import type { Metadata } from 'next'
import { cereUtilizator } from '@/lib/sesiune'
import { listaClienti } from '@/servicii/clienti'
import { FormCerere } from '../FormCerere'

export const metadata: Metadata = { title: 'Cerere nouă' }
export default async function CerereNoua() {
  await cereUtilizator()
  return <div className="max-w-3xl"><h1>Cerere nouă</h1><div className="mt-10"><FormCerere clienti={await listaClienti()} /></div></div>
}
