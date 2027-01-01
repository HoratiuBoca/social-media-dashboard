import type { Metadata } from 'next'
import Link from 'next/link'
import { azi, formatZi } from '@/lib/data'
import { formatBani } from '@/lib/numere'
import { cereUtilizator } from '@/lib/sesiune'
import { listaCereri } from '@/servicii/cereri'

export const metadata: Metadata = { title: 'Cereri' }
const STARI = [['deschise', 'Deschise'], ['ofertata', 'Ofertate'], ['pierduta', 'Pierdute']] as const

export default async function Cereri({ searchParams }: { searchParams: Promise<{ stare?: string }> }) {
  const u = await cereUtilizator()
  const { stare = 'deschise' } = await searchParams
  const toate = await listaCereri(u)
  const din = (s: string) => toate.filter((c) => (s === 'deschise' ? c.stare === 'noua' || c.stare === 'contactata' : c.stare === s))
  const lista = din(stare)
  const zi = azi()
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6"><h1>Cereri</h1><Link href="/cereri/noua" className="buton buton-rosu">Cerere nouă</Link></div>
      <nav aria-label="Filtru" className="mt-10 flex gap-7 border-b">
        {STARI.map(([s, n]) => <Link key={s} href={`/cereri?stare=${s}`} aria-current={stare === s ? 'page' : undefined} className="-mb-px border-b-2 border-transparent pb-3 text-stins hover:text-text aria-[current=page]:border-rosu aria-[current=page]:text-text">{n} <span className="cifre">{din(s).length}</span></Link>)}
      </nav>
      {lista.length === 0 ? <p className="mt-8 text-stins">Nicio cerere aici. Adaugă una când te sună un client.</p> : (
        <ul>
          {lista.map((c) => (
            <li key={c.id} className="border-b">
              <Link href={`/cereri/${c.id}`} className="grid gap-x-8 gap-y-1 py-4 hover:bg-panou md:grid-cols-[1.2fr_2fr_1fr_1fr_1fr] md:items-baseline">
                <span className="text-lg font-medium">{c.nume}</span>
                <span className="text-stins">{c.lucrare.split('\n')[0]}</span>
                <span className="cifre">{c.valoareBani === null ? <span className="text-stins">fără estimare</span> : `aprox. ${formatBani(c.valoareBani, 'RON')}`}</span>
                <span className="text-stins">{c.responsabil}</span>
                <span className={`md:text-right ${c.revenireLa && c.revenireLa < zi ? 'text-galben' : ''}`}>{c.revenireLa ? `revenire ${formatZi(c.revenireLa)}` : c.stare === 'noua' ? 'necontactată' : ''}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
