import type { Metadata } from 'next'
import { actUtilaj } from '@/actions/program'
import { Alege, Bifa, Camp } from '@/components/campuri'
import { Formular } from '@/components/Formular'
import { FormFlux } from '@/components/program/FormFlux'
import { formatCant, scrieSutimi } from '@/lib/numere'
import { cerePagina } from '@/lib/sesiune'
import { listaFluxuri, listaUtilaje, oameni as listaOameni } from '@/servicii/program'
import { listaDepozite } from '@/servicii/stoc'

export const metadata: Metadata = { title: 'Utilaje și fluxuri' }
type D = Awaited<ReturnType<typeof listaDepozite>>
const FormUtilaj = ({ m, depozite }: { m?: Awaited<ReturnType<typeof listaUtilaje>>[number]; depozite: D }) => (
  <Formular actiune={actUtilaj.bind(null, m?.id ?? null)} buton={m ? 'Salvează' : 'Adaugă utilajul'} secundar goleste={!m}>
    <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
      <Camp eticheta="Nume" name="nume" defaultValue={m?.nume} required className="sm:col-span-2" />
      <Alege eticheta="Atelier" name="depozitId" defaultValue={m?.depozitId ?? ''}><option value="">Neales</option>{depozite.map((d) => <option key={d.id} value={d.id}>{d.nume}</option>)}</Alege>
      <Camp eticheta="Mp pe zi" name="mpPeZi" inputMode="decimal" defaultValue={m?.mpPeZi ? scrieSutimi(m.mpPeZi) : ''} ajutor="Lungește singur pasul când lucrarea e mare. Gol dacă nu se măsoară așa." />
      {m && <Bifa eticheta="Folosit" name="activ" defaultChecked={m.activ} />}
    </div>
  </Formular>
)

export default async function SetariProgram() {
  await cerePagina('setari')
  const [utilaje, fluxuri, depozite, echipa] = await Promise.all([listaUtilaje(true), listaFluxuri(true), listaDepozite(), listaOameni()])
  const masini = utilaje.filter((m) => m.activ).map((m) => ({ id: m.id, nume: m.nume })), oameni = echipa.map((o) => ({ id: o.id, nume: o.nume }))
  return (
    <>
      <h1>Utilaje și fluxuri</h1>
      <p className="mt-3 max-w-prose text-stins">Un flux este lista de pași prin care trece o lucrare. Când alegi ziua montajului, pașii își iau singuri zilele înapoi de la ea, sărind peste weekend, sărbători și zilele blocate.</p>
      <div className="mt-12 grid gap-x-16 gap-y-16 lg:grid-cols-[3fr_2fr]">
        <section><h2>Fluxuri</h2>
          <div className="mt-4 border-t">
            {fluxuri.map((f) => <details key={f.id} className="border-b"><summary className="grid grid-cols-[1fr_auto] gap-x-6 py-4 hover:bg-panou"><span className="font-medium">{f.nume}</span><span className="text-stins">{!f.activ ? 'oprit' : f.implicit ? 'propus la lucrările noi' : ''}</span><span className="col-span-2 text-stins">{f.pasi.map((p) => p.nume).join(', ')}</span></summary><div className="pt-2 pb-8"><FormFlux flux={f} utilaje={masini} oameni={oameni} /></div></details>)}
            <details className="border-b"><summary className="py-4"><span className="legatura">Adaugă un flux</span></summary><div className="pt-2 pb-8"><FormFlux utilaje={masini} oameni={oameni} /></div></details>
          </div>
        </section>
        <section><h2>Utilaje</h2>
          <div className="mt-4 border-t">
            {utilaje.map((m) => <details key={m.id} className="border-b"><summary className="flex justify-between gap-6 py-4 hover:bg-panou"><span className="font-medium">{m.nume}</span><span className="cifre text-stins">{!m.activ ? 'oprit' : m.mpPeZi ? `${formatCant(m.mpPeZi)} mp pe zi` : ''}</span></summary><div className="pt-2 pb-8"><FormUtilaj m={m} depozite={depozite} /></div></details>)}
            <details className="border-b"><summary className="py-4"><span className="legatura">Adaugă un utilaj</span></summary><div className="pt-2 pb-8"><FormUtilaj depozite={depozite} /></div></details>
          </div>
        </section>
      </div>
    </>
  )
}
