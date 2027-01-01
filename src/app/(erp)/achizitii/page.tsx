import type { Metadata } from 'next'
import Link from 'next/link'
import { StareaComenzii } from '@/components/Stare'
import { azi, formatZi, ziDin } from '@/lib/data'
import { poate } from '@/lib/drepturi'
import { formatBani, formatCant } from '@/lib/numere'
import { cerePagina } from '@/lib/sesiune'
import { listaComenzi } from '@/servicii/achizitii'
import { Taburi } from './Taburi'

export const metadata: Metadata = { title: 'Achiziții' }
export default async function Achizitii() {
  const u = await cerePagina('stoc')
  const lista = await listaComenzi(u)
  const zi = azi(), costuri = poate(u.rol, 'costuri')
  const deschise = lista.filter((c) => c.stare !== 'receptionata' && c.stare !== 'anulata')
  const inchise = lista.filter((c) => c.stare === 'receptionata' || c.stare === 'anulata')
  const tabel = (randuri: typeof lista, sosire: boolean) => (
    <div className="mt-4 overflow-x-auto"><table className="tabel min-w-[52rem]"><thead><tr><th>Comandă</th><th>Furnizor</th><th>Piatră</th><th className="dr">mp</th>{costuri && <th className="dr">Valoare</th>}<th className="pl-6">{sosire ? 'Sosește' : 'Trimisă'}</th><th>Stare</th></tr></thead>
      <tbody>{randuri.map((c) => (
        <tr key={c.id}><td className="whitespace-nowrap"><Link href={`/achizitii/${c.id}`} className="font-medium hover:underline">{c.numar}</Link></td><td>{c.furnizor}</td><td>{c.pietre || <span className="text-stins">fără linii</span>}{c.consignatie && <span className="block text-sm text-stins">în consignație</span>}</td>
          <td className="dr">{formatCant(c.mp)}</td>{costuri && <td className="dr whitespace-nowrap">{formatBani(c.valoareBani ?? 0, c.moneda)}</td>}
          <td className="cifre pl-6 whitespace-nowrap">{sosire ? (c.sosireLa ? <span className={c.sosireLa < zi && c.stare !== 'ciorna' ? 'text-galben' : ''}>{formatZi(c.sosireLa)}{c.sosireLa < zi && c.stare !== 'ciorna' && ', întârziată'}</span> : <span className="text-stins">fără dată</span>) : c.trimisaLa ? formatZi(ziDin(c.trimisaLa)) : ''}</td>
          <td><StareaComenzii stare={c.stare} />{c.stare === 'partiala' && <span className="block text-sm text-stins">{c.primite} din {c.bucati} bucăți</span>}</td></tr>
      ))}</tbody></table></div>
  )
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6"><h1>Achiziții</h1>{poate(u.rol, 'achizitii') && <Link href="/achizitii/noua" className="buton buton-rosu">Comandă nouă</Link>}</div>
      <Taburi activ="comenzi" />
      <section className="mt-10"><h2>În lucru</h2>{deschise.length ? tabel(deschise, true) : <p className="mt-3 text-stins">Nicio comandă deschisă.</p>}</section>
      {inchise.length > 0 && <section className="mt-16"><h2>Încheiate</h2>{tabel(inchise, false)}</section>}
    </>
  )
}
