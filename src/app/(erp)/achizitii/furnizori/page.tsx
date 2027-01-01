import type { Metadata } from 'next'
import Link from 'next/link'
import { poate } from '@/lib/drepturi'
import { cerePagina } from '@/lib/sesiune'
import { listaFurnizori } from '@/servicii/achizitii'
import { Taburi } from '../Taburi'

export const metadata: Metadata = { title: 'Furnizori' }
export default async function Furnizori() {
  const u = await cerePagina('stoc')
  const lista = await listaFurnizori(true)
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6"><h1>Achiziții</h1>{poate(u.rol, 'achizitii') && <Link href="/achizitii/furnizori/nou" className="buton buton-rosu">Furnizor nou</Link>}</div>
      <Taburi activ="furnizori" />
      {lista.length === 0 ? <p className="mt-10 text-stins">Niciun furnizor încă.</p> : (
        <div className="mt-8 overflow-x-auto"><table className="tabel min-w-[40rem]"><thead><tr><th>Nume</th><th>Țara</th><th>Contact</th><th>Telefon</th><th>Email</th></tr></thead>
          <tbody>{lista.map((f) => <tr key={f.id} className={f.activ ? '' : 'text-stins'}><td><Link href={`/achizitii/furnizori/${f.id}`} className="font-medium hover:underline">{f.nume}</Link>{!f.activ && ', nu mai lucrăm'}</td><td>{f.tara}</td><td>{f.contact}</td><td className="cifre whitespace-nowrap">{f.telefon}</td><td>{f.email}</td></tr>)}</tbody></table></div>
      )}
    </>
  )
}
