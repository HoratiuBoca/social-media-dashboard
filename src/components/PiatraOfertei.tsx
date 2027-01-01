import Link from 'next/link'
import { actElibereaza } from '@/actions/stoc'
import { Actiune } from '@/components/Actiune'
import { dimensiuni } from '@/components/Placa'
import { Semn } from '@/components/Stare'
import { formatZi } from '@/lib/data'
import { formatCant } from '@/lib/numere'
import type { piatraOfertei } from '@/servicii/stoc'

/** Pe ofertă: câtă piatră trebuie, ce e deja pus deoparte și dacă mai este. */
export function PiatraOfertei({ id, piatra, fixa, deschisa, poateElibera = true }: { id: string; piatra: (Awaited<ReturnType<typeof piatraOfertei>>[number] & { consumat?: number })[]; fixa: boolean; deschisa: boolean; poateElibera?: boolean }) {
  if (!piatra.length) return null
  return (
    <section className="mt-20 border-t pt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-4"><h2>Piatra din stoc</h2>{deschisa && <Link href={`/stoc?oferta=${id}`} className="buton buton-mic">Alege plăcile</Link>}</div>
      <ul className="mt-4 border-t">
        {piatra.map((p) => {
          const lipsa = Math.max(0, p.necesar - p.rezervat - (p.consumat ?? 0))
          const [semn, text] = !lipsa ? ['verde', p.rezervat ? 'Rezervată toată' : 'Tăiată toată'] as const : p.liber >= lipsa ? ['gol', `Mai trebuie ${formatCant(lipsa)} mp, sunt ${formatCant(p.liber)} mp liberi`] as const : ['rosu', p.liber ? `Mai trebuie ${formatCant(lipsa)} mp, dar sunt liberi doar ${formatCant(p.liber)} mp` : `Mai trebuie ${formatCant(lipsa)} mp și nu este nimic liber`] as const
          return (
            <li key={p.variantaId} className="border-b py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1"><span className="font-medium">{p.nume}<span className="font-normal text-stins">, {formatCant(p.necesar)} mp</span></span><Semn fel={semn}><span className="whitespace-normal">{text}</span></Semn></div>
              {p.drum.length > 0 && <p className="mt-1 text-stins">{p.drum.map((d) => `${formatCant(d.mp)} mp ${d.sosireLa ? `sosesc ${formatZi(d.sosireLa)}` : 'pe drum'}`).join(', ')}</p>}
              {p.placi.length > 0 && <ul className="mt-3 flex flex-wrap gap-x-8 gap-y-3">{p.placi.map((x) => <li key={x.rezervareId} className="flex items-center gap-4"><span><Link href={`/stoc/${x.cod}`} className="legatura">{x.cod}</Link><span className="text-stins">, {dimensiuni(x)}{x.fel === 'dale' && `, ${x.bucati} buc`}{!fixa && `, până la ${formatZi(x.panaLa)}`}</span></span>{poateElibera && <Actiune mic actiune={actElibereaza.bind(null, x.rezervareId)}>Eliberează</Actiune>}</li>)}</ul>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
