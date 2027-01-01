import type { Metadata } from 'next'
import Link from 'next/link'
import { Banda } from '@/components/lucrari/Banda'
import { Semn } from '@/components/Stare'
import { ziDin, ziScurta } from '@/lib/data'
import { poate } from '@/lib/drepturi'
import { formatBani, formatSuma, numara } from '@/lib/numere'
import { cerePagina } from '@/lib/sesiune'
import { listaLucrari, type RandLucrare } from '@/servicii/lucrari'

export const metadata: Metadata = { title: 'Lucrări' }

const EtapaText = ({ l }: { l: RandLucrare }) => (
  l.stare === 'anulata' ? <Semn fel="taiat">Anulată</Semn> : l.stare === 'terminata' ? <Semn fel="verde">Predată</Semn>
    : !l.pasi.length ? <Semn fel="jumatate">De programat</Semn> : l.etapa.intarziata ? <Semn fel="galben">{l.etapa.text}, întârziată</Semn> : <>{l.etapa.text}</>
)

export default async function Lucrari({ searchParams }: { searchParams: Promise<{ vedere?: string; q?: string }> }) {
  const u = await cerePagina('lucrari', 'vanzari')
  const { vedere, q = '' } = await searchParams
  const incheiate = vedere === 'incheiate'
  const lista = await listaLucrari(u, { incheiate, cauta: q })
  const vedeBani = poate(u.rol, 'vanzari')
  const legatura = (v: string) => `/lucrari?${new URLSearchParams({ ...(v ? { vedere: v } : {}), ...(q ? { q } : {}) })}`
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6"><h1>Lucrări</h1><Link href="/program" className="buton">Vezi programul</Link></div>
      <div className="mt-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <form role="search" className="w-full max-w-md">{incheiate && <input type="hidden" name="vedere" value="incheiate" />}<label className="eticheta" htmlFor="q">Caută după lucrare, client sau adresă</label><input id="q" name="q" type="search" defaultValue={q} className="camp" /></form>
        <nav aria-label="Vedere" className="flex gap-6">{[['', 'În lucru'], ['incheiate', 'Încheiate']].map(([v, n]) => <Link key={v} href={legatura(v!)} aria-current={incheiate === (v === 'incheiate') ? 'page' : undefined} className="border-b-2 border-transparent pb-1 text-stins hover:text-text aria-[current=page]:border-rosu aria-[current=page]:text-text">{n}</Link>)}</nav>
      </div>
      {lista.length === 0 ? <p className="mt-10 max-w-prose text-stins">{q ? 'Nicio lucrare nu se potrivește căutării.' : incheiate ? 'Nicio lucrare încheiată încă.' : 'Nicio lucrare deschisă. Lucrarea apare singură aici când clientul acceptă oferta.'}</p> : (
        <ul className="mt-8 border-t border-linie-tare">
          {lista.map((l) => (
            <li key={l.id} className="border-b"><Link href={`/lucrari/${l.id}`} className={`grid gap-x-10 gap-y-3 py-5 hover:bg-panou lg:items-center ${vedeBani ? 'lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_7rem_11rem]' : 'lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_9rem]'}`}>
              <span><span className="block text-lg leading-snug font-medium">{l.titlu}</span><span className="block text-stins">{l.client}{l.depozit && `, ${l.depozit}`}</span></span>
              <span>{l.pasi.length > 0 && <Banda pasi={l.pasi} className="mb-2" />}<span className="text-[0.95rem]"><EtapaText l={l} /></span></span>
              <span className="lg:text-right">{incheiate ? <><span className="eticheta">Închisă</span>{l.incheiataLa && ziScurta(ziDin(l.incheiataLa))}</> : l.montaj ? <><span className="eticheta">Montaj</span>{ziScurta(l.montaj)}</> : null}</span>
              {l.bani && <span className="cifre lg:text-right"><span className="eticheta">{l.bani.rest > 0 ? 'Rest de plată' : l.bani.rest < 0 ? 'Plătit în plus' : 'Plătită'}</span>{l.bani.rest !== 0 ? formatBani(Math.abs(l.bani.rest), l.bani.moneda) : formatBani(l.bani.total, l.bani.moneda)}{!incheiate && l.bani.avansLipsa > 0 && <span className="block text-[0.95rem] text-galben">avans lipsă {formatSuma(l.bani.avansLipsa)}</span>}</span>}
            </Link></li>
          ))}
        </ul>
      )}
      {lista.length > 8 && <p className="mt-5 text-stins">{numara(lista.length, 'lucrare', 'lucrări')}</p>}
    </>
  )
}
