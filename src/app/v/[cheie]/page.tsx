import type { Metadata } from 'next'
import { sauNegasit } from '@/actions/baza'
import { Vizita } from '@/components/lucrari/Vizita'
import { Sigla } from '@/components/Sigla'
import { Semn } from '@/components/Stare'
import { interval, perioada, ziLunga } from '@/lib/data'
import { vizitaPublica } from '@/servicii/sarcini'
import { citesteSetari } from '@/servicii/setari'

export const metadata: Metadata = { title: { absolute: 'Programarea dumneavoastră, Marmorex' }, robots: { index: false } }

/** Linkul pe care îl primește clientul. Fără prețuri și fără oamenii din echipă. */
export default async function VizitaClient({ params }: { params: Promise<{ cheie: string }> }) {
  const { cheie } = await params
  const [v, firma] = await Promise.all([sauNegasit(vizitaPublica(cheie)), citesteSetari()])
  const x = v.urmatoarea
  return (
    <div className="mx-auto max-w-[56rem] px-[clamp(1rem,3.4vw,3rem)] pb-24">
      <header className="flex h-20 items-center border-b"><Sigla className="h-[1.35rem]" /></header>
      <main className="py-12">
        <p className="text-stins">{v.titlu}, {v.client}</p>
        {v.stare === 'anulata' ? <h1 className="mt-3">Lucrarea a fost anulată</h1> : v.stare === 'terminata' ? <><h1 className="mt-3">Lucrarea este predată</h1><p className="mt-4 text-lg text-stins">Vă mulțumim. Procesul-verbal semnat rămâne la această adresă.</p></>
          : x ? <><p className="mt-8 text-lg">{x.nume}</p><h1 className="mt-1 first-letter:uppercase">{ziLunga(x.dela)}</h1><p className="mt-3 text-xl">{[interval(x.ora, x.oraPana), x.panaLa !== x.dela && `ține până ${ziLunga(x.panaLa)}`].filter(Boolean).join(', ') || 'Ora v-o spunem la telefon.'}</p>{v.adresa && <p className="mt-2 text-stins">{v.adresa}</p>}
            {x.confirmare === 'confirmata' && <p role="status" className="mt-8 border-l-2 border-verde pl-4 text-lg">Ați confirmat ziua. Vă mulțumim.</p>}{x.confirmare === 'alta_zi' && <p role="status" className="mt-8 border-l-2 border-galben pl-4 text-lg">Am primit mesajul dumneavoastră și vă sunăm.<span className="block text-base text-stins">{x.mesaj}</span></p>}
            <Vizita cheie={cheie} sarcinaId={x.id} dela={x.dela} ora={x.ora} raspuns={x.confirmare} /></>
            : <><h1 className="mt-3">{v.vizite.length ? 'Suntem în lucru' : 'Pregătim programarea'}</h1><p className="mt-4 text-lg text-stins">{v.vizite.length ? 'Nu aveți nimic de confirmat acum.' : 'Ziua apare aici imediat ce o stabilim.'}</p></>}
        {v.vizite.length > 0 && <section className="mt-16"><h2>Vizitele noastre</h2><ul className="mt-4 border-t">{v.vizite.map((y) => <li key={y.id} className="flex flex-wrap items-baseline justify-between gap-x-6 border-b py-3.5"><span>{y.nume}</span><span className="flex items-baseline gap-5"><span className="cifre text-stins">{perioada(y.dela, y.panaLa)}</span>{y.predata && <a className="legatura" href={`/v/${cheie}/pv`} target="_blank">Procesul-verbal</a>}{y.stare === 'gata' ? <Semn fel="verde">Gata</Semn> : y.confirmare === 'alta_zi' ? <Semn fel="galben">Ați cerut altă zi</Semn> : y.confirmare === 'confirmata' ? <Semn fel="plin">Confirmată</Semn> : <Semn fel="gol">Programată</Semn>}</span></li>)}</ul></section>}
        <p className="mt-12 text-stins">Pentru orice întrebare, {v.agent}{v.telefon && <>, <a className="legatura cifre text-text" href={`tel:${v.telefon.replace(/\s/g, '')}`}>{v.telefon}</a></>}.</p>
      </main>
      <footer className="border-t pt-6 text-sm text-stins">{[firma.firma, firma.adresa, firma.telefon].filter(Boolean).join(', ')}</footer>
    </div>
  )
}
