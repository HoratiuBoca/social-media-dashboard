import type { Metadata } from 'next'
import Link from 'next/link'
import { poate } from '@/lib/drepturi'
import { formatSuma } from '@/lib/numere'
import { cerePagina } from '@/lib/sesiune'
import { listaProduse } from '@/servicii/catalog'

export const metadata: Metadata = { title: 'Catalog' }
export default async function Catalog({ searchParams }: { searchParams: Promise<{ categorie?: string }> }) {
  const u = await cerePagina('vanzari', 'stoc')
  const { categorie } = await searchParams
  const toate = await listaProduse()
  const materiale = toate.filter((p) => p.fel === 'material')
  const categorii = [...new Set(materiale.map((p) => p.categorie))]
  const vizibile = categorie ? materiale.filter((p) => p.categorie === categorie) : materiale
  const altele = [...Map.groupBy(toate.filter((p) => p.fel !== 'material'), (p) => p.categorie)]
  const pret = (p: (typeof toate)[number]) => p.deLa ? `${p.nrVariante > 1 ? 'de la ' : ''}${formatSuma(p.deLa.bani)} ${p.deLa.moneda}/${p.unitate.toLowerCase()}` : 'fără preț'
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6"><h1>Catalog</h1>{poate(u.rol, 'catalog') && <Link href="/catalog/nou" className="buton buton-rosu">Adaugă în catalog</Link>}</div>
      <nav aria-label="Categorii" className="mt-10 flex gap-7 overflow-x-auto border-b">
        {[undefined, ...categorii].map((c) => <Link key={c ?? 'toate'} href={c ? `/catalog?categorie=${encodeURIComponent(c)}` : '/catalog'} aria-current={categorie === c ? 'page' : undefined} className="-mb-px border-b-2 border-transparent pb-3 whitespace-nowrap text-stins hover:text-text aria-[current=page]:border-rosu aria-[current=page]:text-text">{c ?? 'Toate pietrele'}</Link>)}
      </nav>
      <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-7 md:grid-cols-3 lg:grid-cols-4">
        {vizibile.map((p) => (
          <li key={p.id} className={p.activ ? '' : 'opacity-50'}>
            <Link href={`/catalog/${p.id}`} className="group block">
              <span className="block aspect-[3/2] piatra group-hover:outline-2 group-hover:outline-rosu" style={p.imagine ? { backgroundImage: `url(${p.imagine})` } : undefined} />
              <span className="mt-2.5 block text-lg leading-snug font-medium">{p.nume}</span>
              <span className="block text-[0.95rem] text-stins">{p.activ ? pret(p) : 'scos din ofertă'}</span>
            </Link>
          </li>
        ))}
      </ul>
      {!categorie && altele.map(([c, lista]) => (
        <section key={c} className="mt-16 grid gap-x-16 gap-y-4 lg:grid-cols-[1fr_3fr]">
          <h2>{c}</h2>
          <ul className="border-t">{lista.map((p) => <li key={p.id} className="border-b"><Link href={`/catalog/${p.id}`} className="flex justify-between gap-6 py-3.5 hover:bg-panou"><span>{p.nume}</span><span className="cifre">{pret(p)}</span></Link></li>)}</ul>
        </section>
      ))}
    </>
  )
}
