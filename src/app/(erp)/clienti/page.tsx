import type { Metadata } from 'next'
import Link from 'next/link'
import { cereUtilizator } from '@/lib/sesiune'
import { listaClienti } from '@/servicii/clienti'

export const metadata: Metadata = { title: 'Clienți' }
export default async function Clienti({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await cereUtilizator()
  const { q = '' } = await searchParams
  const lista = await listaClienti(q)
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6"><h1>Clienți</h1><Link href="/clienti/nou" className="buton buton-rosu">Client nou</Link></div>
      <form className="mt-10 max-w-md" role="search"><label className="eticheta" htmlFor="q">Caută după nume, telefon sau cod fiscal</label><input id="q" name="q" type="search" defaultValue={q} className="camp" /></form>
      {lista.length === 0 ? <p className="mt-8 text-stins">{q ? `Niciun client pentru „${q}”.` : 'Niciun client încă.'}</p> : (
        <div className="mt-8 overflow-x-auto"><table className="tabel min-w-[44rem]"><thead><tr><th>Nume</th><th>Contact</th><th>Telefon</th><th>Localitate</th><th>Nivel de preț</th></tr></thead>
          <tbody>{lista.map((c) => <tr key={c.id}><td><Link href={`/clienti/${c.id}`} className="font-medium hover:underline">{c.nume}</Link></td><td>{c.contact || <span className="text-stins">{c.fel === 'persoana' ? 'persoană fizică' : ''}</span>}</td><td className="cifre whitespace-nowrap">{c.telefon}</td><td>{c.localitate}</td><td>{c.nivel}</td></tr>)}</tbody></table></div>
      )}
    </>
  )
}
