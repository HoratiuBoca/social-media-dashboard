import type { Metadata } from 'next'
import Link from 'next/link'
import { actInventar } from '@/actions/stoc'
import { Alege } from '@/components/campuri'
import { Formular } from '@/components/Formular'
import { Semn } from '@/components/Stare'
import { formatMoment } from '@/lib/data'
import { numara } from '@/lib/numere'
import { cerePagina } from '@/lib/sesiune'
import { listaInventare } from '@/servicii/inventar'
import { listaDepozite } from '@/servicii/stoc'

export const metadata: Metadata = { title: 'Inventar' }
export default async function Inventare() {
  await cerePagina('stoc')
  const [lista, depozite] = await Promise.all([listaInventare(), listaDepozite()])
  return (
    <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[2fr_3fr]">
      <div>
        <h1>Inventar</h1>
        <p className="mt-4 max-w-md text-stins">Mergi prin curte cu telefonul și scanează fiecare etichetă. La sfârșit vezi ce lipsește și ce era trecut în alt loc. Pot scana mai mulți oameni deodată.</p>
        <Formular actiune={actInventar} buton="Pornește" asteapta="Se pornește…" className="mt-8 max-w-sm"><Alege eticheta="Depozitul" name="depozitId">{depozite.map((d) => <option key={d.id} value={d.id}>{d.nume}</option>)}</Alege></Formular>
      </div>
      <section>
        <h2>Făcute până acum</h2>
        {lista.length === 0 ? <p className="mt-3 text-stins">Niciun inventar încă.</p> : (
          <ul className="mt-4 border-t">{lista.map((i) => (
            <li key={i.id} className="border-b"><Link href={`/stoc/inventar/${i.id}`} className="grid grid-cols-[1fr_auto] gap-x-6 py-3.5 hover:bg-panou">
              <span className="text-lg font-medium">{i.depozit}</span><span className="justify-self-end">{i.inchisLa ? <Semn fel="verde">Închis</Semn> : <Semn fel="jumatate">În lucru</Semn>}</span>
              <span className="text-stins">{i.cine}, {formatMoment(i.pornitLa)}</span><span className="text-right text-stins">{numara(i.gasite, 'găsită', 'găsite')}{i.rezultat && i.rezultat.lipsa.length > 0 && `, ${i.rezultat.lipsa.length} lipsă`}</span>
            </Link></li>
          ))}</ul>
        )}
      </section>
    </div>
  )
}
