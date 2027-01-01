import type { Metadata } from 'next'
import Link from 'next/link'
import { actConfirmaLipsa, actInchideInventar } from '@/actions/stoc'
import { sauNegasit } from '@/actions/baza'
import { Actiune } from '@/components/Actiune'
import { dimensiuni } from '@/components/Placa'
import { Semn } from '@/components/Stare'
import { formatMoment } from '@/lib/data'
import { numara } from '@/lib/numere'
import { cerePagina } from '@/lib/sesiune'
import { fisaInventar } from '@/servicii/inventar'
import { Numaratoare } from './Numaratoare'

export const metadata: Metadata = { title: 'Inventar' }
const Coduri = ({ titlu, nota, coduri }: { titlu: string; nota: string; coduri: string[] }) => coduri.length === 0 ? null : (
  <section><h2>{titlu}</h2><p className="mt-1 text-stins">{nota}</p><p className="mt-3 flex flex-wrap gap-x-5 gap-y-2">{coduri.map((c) => <Link key={c} href={`/stoc/${c}`} className="legatura">{c}</Link>)}</p></section>
)

export default async function Inventar({ params }: { params: Promise<{ id: string }> }) {
  await cerePagina('stoc')
  const { id } = await params
  const i = await sauNegasit(fisaInventar(id))
  if (!i.inchisLa) {
    const total = i.gasite.length + i.lipsa.length
    return (
      <Numaratoare id={id} depozit={i.depozit} total={total} gasite={i.gasite} lipsa={i.lipsa}>
        <Actiune actiune={actInchideInventar.bind(null, id)} intreaba={i.lipsa.length ? `Mai ${i.lipsa.length === 1 ? 'este o bucată negăsită' : `sunt ${i.lipsa.length} negăsite`}. Rămân în stoc până confirmi fiecare lipsă, dar numărătoarea nu se mai poate continua.` : 'Ai găsit tot. După închidere, numărătoarea nu se mai poate schimba.'}>Închide inventarul</Actiune>
      </Numaratoare>
    )
  }
  const r = i.rezultat!
  const confirmate = r.lipsa.length - i.ramase.length
  const curat = !r.lipsa.length && !r.mutate.length && !r.iesite.length && !r.diferente.length
  return (
    <div className="max-w-4xl">
      <p className="text-stins">Inventar, {formatMoment(i.inchisLa)}</p>
      <h1 className="mt-1">{i.depozit}</h1>
      <p className="mt-5 text-lg">{curat ? <Semn fel="verde"><span className="whitespace-normal">Totul se potrivește: {numara(r.gasite, 'bucată găsită', 'bucăți găsite')}, la locul lor.</span></Semn> : `${numara(r.gasite, 'bucată găsită', 'bucăți găsite')}${r.lipsa.length ? `, ${r.lipsa.length} lipsă` : ''}.`}</p>
      <div className="mt-12 grid gap-12">
        {r.lipsa.length > 0 && (
          <section>
            <h2>Lipsă</h2>
            <p className="mt-1 text-stins">{i.ramase.length ? 'Ce e pe listă apare încă în stoc. Mai caută, iar ce chiar nu mai este scoate de aici.' : 'Toate lipsurile au fost lămurite.'}{confirmate > 0 && i.ramase.length > 0 && ` Deja lămurite: ${confirmate}.`}</p>
            {i.ramase.length > 0 && <ul className="mt-4 border-t">{i.ramase.map((p) => (
              <li key={p.cod} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b py-3.5"><span><Link href={`/stoc/${p.cod}`} className="text-lg font-medium hover:underline">{p.cod}</Link><span className="block text-stins">{p.nume}, {dimensiuni(p)}{p.raft && `, ${p.raft}`}</span></span><Actiune mic actiune={actConfirmaLipsa.bind(null, id, p.cod)} intreaba={`${p.cod} iese din stoc ca lipsă la inventar.`}>Scoate din stoc</Actiune></li>
            ))}</ul>}
          </section>
        )}
        {r.diferente.length > 0 && <section><h2>Dale numărate altfel</h2><ul className="mt-4 border-t">{r.diferente.map((d) => <li key={d.cod} className="flex justify-between border-b py-3"><Link href={`/stoc/${d.cod}`} className="font-medium hover:underline">{d.cod}</Link><span className="cifre">{d.scriptic} în evidență, {d.gasit} găsite</span></li>)}</ul></section>}
        <Coduri titlu="Erau trecute în alt depozit" nota={`Acum sunt la ${i.depozit}.`} coduri={r.mutate} />
        <Coduri titlu="Apar ca ieșite din stoc" nota="Le-ai găsit în curte, dar în evidență sunt tăiate, returnate sau rebut. Deschide-le și hotărăște." coduri={r.iesite} />
      </div>
    </div>
  )
}
