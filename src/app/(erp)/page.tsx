import type { Metadata } from 'next'
import Link from 'next/link'
import { Stare } from '@/components/Stare'
import { adaugaZile, azi, formatZi, zileIntre } from '@/lib/data'
import { poate } from '@/lib/drepturi'
import { formatBani, formatCant, numara } from '@/lib/numere'
import { cereUtilizator } from '@/lib/sesiune'
import { deSosit } from '@/servicii/achizitii'
import { panouAzi } from '@/servicii/panou'
import { rezervariCareExpira } from '@/servicii/stoc'

export const metadata: Metadata = { title: 'Azi' }

const zile = (n: number) => (n === 1 ? 'o zi' : numara(n, '', 'zile'))

export default async function Azi() {
  const u = await cereUtilizator()
  const zi = azi()
  const vanzari = poate(u.rol, 'vanzari')
  const [{ oferte, deSunat, agenti }, sosiri, expira] = await Promise.all([panouAzi(u), poate(u.rol, 'stoc') ? deSosit(u) : [], rezervariCareExpira(u, adaugaZile(zi, 2))])
  const titlu = new Intl.DateTimeFormat('ro-RO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${zi}T12:00:00Z`))
  const asteapta = oferte.filter((o) => o.stare === 'trimisa').sort((a, b) => b.zile - a.zile)
  const deAprobat = oferte.filter((o) => o.stare === 'aprobare')
  const ciorne = oferte.filter((o) => o.stare === 'ciorna')
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h1 className="first-letter:uppercase">{titlu}</h1>
        {vanzari ? <div className="flex gap-3"><Link href="/cereri/noua" className="buton">Cerere nouă</Link><Link href="/oferte/noua" className="buton buton-rosu">Ofertă nouă</Link></div> : <Link href="/stoc/scaneaza" className="buton buton-rosu">Scanează</Link>}
      </div>
      <div className="mt-12 grid gap-x-16 gap-y-14 lg:grid-cols-[3fr_2fr]">
        {vanzari && <div className="grid content-start gap-14">
          <section>
            <h2>De sunat</h2>
            {deSunat.length === 0 ? <p className="mt-3 text-stins">Nicio revenire programată pentru azi.</p> : (
              <ul className="mt-4 border-t">
                {deSunat.map((c) => {
                  const intarziere = zileIntre(c.revenireLa!, zi)
                  return (
                    <li key={c.id} className="grid grid-cols-[1fr_auto] gap-x-6 border-b py-3.5">
                      <Link href={`/cereri/${c.id}`} className="text-lg font-medium hover:underline">{c.nume}</Link>
                      {c.telefon && <a href={`tel:${c.telefon.replace(/\s/g, '')}`} className="self-center">{c.telefon}</a>}
                      <span className="text-stins">{c.lucrare.split('\n')[0]}</span>
                      <span className="text-right text-stins">{intarziere > 0 ? <span className="text-galben">întârziat {zile(intarziere)}</span> : 'azi'}</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
          <section>
            <h2>Oferte fără răspuns</h2>
            {asteapta.length === 0 ? <p className="mt-3 text-stins">Toate ofertele trimise au primit răspuns.</p> : (
              <ul className="mt-4 border-t">
                {asteapta.map((o) => (
                  <li key={o.id} className="grid grid-cols-[2.75rem_1fr_auto] items-baseline gap-x-4 sm:grid-cols-[4.5rem_1fr_auto] sm:gap-x-5 border-b py-3.5">
                    <span className="row-span-2 self-center text-[2rem] leading-none font-medium">{o.zile}<span className="block pt-1 text-sm leading-tight font-normal text-stins">{o.zile === 1 ? 'zi' : 'zile'}</span></span>
                    <Link href={`/oferte/${o.id}`} className="text-lg font-medium hover:underline">{o.titlu}</Link>
                    <span className="cifre">{formatBani(o.totalBani, o.moneda)}</span>
                    <span className="text-stins">{o.client}</span>
                    <span className="text-right text-[0.95rem]"><Stare stare="trimisa" alerta={o.alerta} text={o.expirata ? `expirată ${formatZi(o.valabilaPana)}` : o.alerta === 'rosu' ? 'peste 14 zile' : o.alerta === 'galben' ? 'peste 7 zile' : 'recentă'} /></span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>}
        <div className="grid content-start gap-14">
          {poate(u.rol, 'aproba_discount') && deAprobat.length > 0 && (
            <section>
              <h2>De aprobat</h2>
              <ul className="mt-4 border-t">{deAprobat.map((o) => (
                <li key={o.id} className="border-b py-3.5"><Link href={`/oferte/${o.id}`} className="text-lg font-medium hover:underline">{o.titlu}</Link><p className="text-stins">{o.responsabil} cere o reducere peste limită, {formatBani(o.totalBani, o.moneda)}</p></li>
              ))}</ul>
            </section>
          )}
          {expira.length > 0 && (
            <section>
              <h2>Rezervări care expiră</h2>
              <ul className="mt-4 border-t">{expira.map((r) => <li key={r.id} className="grid grid-cols-[1fr_auto] gap-x-4 border-b py-3"><Link href={`/stoc/${r.cod}`} className="hover:underline">{r.cod}, {r.produs}<span className="block text-[0.95rem] text-stins">{r.oferta ?? r.client}</span></Link><span className={r.panaLa === zi ? 'text-galben' : 'text-stins'}>{r.panaLa === zi ? 'azi' : formatZi(r.panaLa)}</span></li>)}</ul>
            </section>
          )}
          {poate(u.rol, 'stoc') && (
            <section>
              <h2>Ce sosește</h2>
              {sosiri.length === 0 ? <p className="mt-3 text-stins">Nicio comandă pe drum.</p> : (
                <ul className="mt-4 border-t">{sosiri.slice(0, 8).map((c) => <li key={c.id} className="grid grid-cols-[1fr_auto] gap-x-4 border-b py-3"><Link href={`/achizitii/${c.id}`} className="hover:underline">{c.furnizor}<span className="block text-[0.95rem] text-stins">{c.pietre}, {formatCant(c.mp)} mp</span></Link><span className={c.sosireLa && c.sosireLa < zi ? 'text-galben' : 'text-stins'}>{!c.sosireLa ? 'fără dată' : c.sosireLa === zi ? 'azi' : c.sosireLa < zi ? `întârziată ${zile(zileIntre(c.sosireLa, zi))}` : formatZi(c.sosireLa)}</span></li>)}</ul>
              )}
            </section>
          )}
          {vanzari && <section>
            <h2>Ciorne</h2>
            {ciorne.length === 0 ? <p className="mt-3 text-stins">Nicio ofertă începută.</p> : (
              <ul className="mt-4 border-t">{ciorne.slice(0, 8).map((o) => (
                <li key={o.id} className="flex items-baseline justify-between gap-4 border-b py-3"><Link href={`/oferte/${o.id}`} className="hover:underline">{o.titlu}<span className="block text-[0.95rem] text-stins">{o.client}</span></Link><span className="cifre">{formatBani(o.totalBani, o.moneda)}</span></li>
              ))}</ul>
            )}
          </section>}
          {agenti.length > 0 && (
            <section>
              <h2>Oferte câștigate, 90 de zile</h2>
              <table className="tabel mt-4"><thead><tr><th>Responsabil</th><th className="dr">Câștigate</th><th className="dr">Rată</th></tr></thead>
                <tbody>{agenti.map((a) => <tr key={a.nume}><td>{a.nume}</td><td className="dr">{a.castigate} din {a.decise}</td><td className="dr">{a.rata}%</td></tr>)}</tbody></table>
            </section>
          )}
        </div>
      </div>
    </>
  )
}
