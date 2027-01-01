import type { Metadata } from 'next'
import Link from 'next/link'
import { NUME_STARE, Stare } from '@/components/Stare'
import { formatZi } from '@/lib/data'
import { convertesteBani, formatBani, formatSuma } from '@/lib/numere'
import { cereUtilizator } from '@/lib/sesiune'
import { listaOferte } from '@/servicii/panou'

export const metadata: Metadata = { title: 'Oferte' }
const COLOANE = [['În lucru', ['ciorna', 'aprobare']], ['Trimise', ['trimisa']], ['Acceptate', ['acceptata']], ['Refuzate', ['refuzata']]] as const

export default async function Oferte({ searchParams }: { searchParams: Promise<{ vedere?: string; q?: string }> }) {
  const u = await cereUtilizator()
  const { vedere, q = '' } = await searchParams
  const cauta = q.trim().toLocaleLowerCase('ro')
  const oferte = (await listaOferte(u)).filter((o) => !cauta || `${o.numar} ${o.titlu} ${o.client}`.toLocaleLowerCase('ro').includes(cauta))
  const lista = vedere === 'lista'
  const legatura = (v: string) => `/oferte?${new URLSearchParams({ ...(v ? { vedere: v } : {}), ...(q ? { q } : {}) })}`
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6"><h1>Oferte</h1><Link href="/oferte/noua" className="buton buton-rosu">Ofertă nouă</Link></div>
      <div className="mt-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <form role="search" className="w-full max-w-md">{lista && <input type="hidden" name="vedere" value="lista" />}<label className="eticheta" htmlFor="q">Caută după număr, lucrare sau client</label><input id="q" name="q" type="search" defaultValue={q} className="camp" /></form>
        <nav aria-label="Vedere" className="flex gap-6">{[['', 'Pe stadii'], ['lista', 'Listă']].map(([v, n]) => <Link key={v} href={legatura(v!)} aria-current={lista === (v === 'lista') ? 'page' : undefined} className="border-b-2 border-transparent pb-1 text-stins hover:text-text aria-[current=page]:border-rosu aria-[current=page]:text-text">{n}</Link>)}</nav>
      </div>
      {lista ? (
        <div className="mt-8 overflow-x-auto"><table className="tabel min-w-[56rem]"><thead><tr><th>Număr</th><th>Lucrare</th><th>Client</th><th>Responsabil</th><th>Stare</th><th>Valabilă până la</th><th className="dr">Total cu TVA</th></tr></thead>
          <tbody>{oferte.map((o) => <tr key={o.id}><td className="cifre whitespace-nowrap">{o.numar}{o.versiune > 1 && ` v${o.versiune}`}</td><td><Link href={`/oferte/${o.id}`} className="font-medium hover:underline">{o.titlu}</Link></td><td>{o.client}</td><td>{o.responsabil}</td><td><Stare stare={o.stare} alerta={o.alerta} /></td><td className="cifre">{formatZi(o.valabilaPana)}</td><td className="dr whitespace-nowrap">{formatBani(o.totalBani, o.moneda)}</td></tr>)}</tbody></table></div>
      ) : (
        <div className="-mx-[clamp(1rem,3.4vw,3rem)] relative mt-10 flex snap-x scroll-px-4 gap-8 overflow-x-auto px-[clamp(1rem,3.4vw,3rem)] lg:grid lg:grid-cols-4">
          {COLOANE.map(([nume, stari]) => {
            const ale = oferte.filter((o) => (stari as readonly string[]).includes(o.stare))
            const suma = ale.reduce((a, o) => a + convertesteBani(o.totalBani, o.moneda, 'RON', o.curs), 0)
            return (
              <section key={nume} className="w-[82vw] max-w-sm shrink-0 snap-start lg:w-auto">
                <h2 className="flex items-baseline justify-between border-b border-linie-tare pb-3">{nume}<span className="text-base font-normal text-stins">{ale.length}</span></h2>
                <p className="py-3 text-stins">{formatSuma(suma)} lei</p>
                <ul>{ale.map((o) => (
                  <li key={o.id} className="border-t"><Link href={`/oferte/${o.id}`} className="block py-4 hover:bg-panou">
                    <span className="block text-lg leading-snug font-medium">{o.titlu}</span><span className="block text-stins">{o.client}</span>
                    <span className="mt-2 flex items-baseline justify-between gap-3"><span>{formatBani(o.totalBani, o.moneda)}</span>
                      <span className="text-[0.95rem]">{o.stare === 'trimisa' ? <Stare stare="trimisa" alerta={o.alerta} text={o.expirata ? 'expirată' : o.zile === 0 ? 'azi' : `${o.zile} ${o.zile === 1 ? 'zi' : 'zile'}`} /> : o.stare === 'aprobare' ? <Stare stare="aprobare" /> : <span className="sr-only">{NUME_STARE[o.stare]}</span>}</span></span>
                  </Link></li>
                ))}</ul>
              </section>
            )
          })}
        </div>
      )}
    </>
  )
}
