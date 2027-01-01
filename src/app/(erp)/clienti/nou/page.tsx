import type { Metadata } from 'next'
import { poate } from '@/lib/drepturi'
import { cereUtilizator } from '@/lib/sesiune'
import { listaNiveluri } from '@/servicii/clienti'
import { FormClient } from '../FormClient'

export const metadata: Metadata = { title: 'Client nou' }
export default async function ClientNou() {
  const u = await cereUtilizator()
  return <div className="max-w-3xl"><h1>Client nou</h1><div className="mt-10"><FormClient niveluri={await listaNiveluri()} poateNivel={poate(u.rol, 'catalog')} /></div></div>
}
