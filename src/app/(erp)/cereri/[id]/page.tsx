import type { Metadata } from 'next'
import Link from 'next/link'
import { actNota, actOfertaDinCerere, actPierde } from '@/actions/clienti'
import { sauNegasit } from '@/actions/baza'
import { Camp, Text } from '@/components/campuri'
import { Formular } from '@/components/Formular'
import { Stare } from '@/components/Stare'
import { formatMoment } from '@/lib/data'
import { cereUtilizator } from '@/lib/sesiune'
import { fisaCerere } from '@/servicii/cereri'
import { listaClienti } from '@/servicii/clienti'
import { FormCerere } from '../FormCerere'

export const metadata: Metadata = { title: 'Cerere' }
export default async function Cerere({ params }: { params: Promise<{ id: string }> }) {
  const u = await cereUtilizator()
  const { id } = await params
  const [{ cerere: c, note, oferte, responsabil }, clienti] = await Promise.all([sauNegasit(fisaCerere(u, id)), listaClienti()])
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div><h1>{c.nume}</h1><p className="mt-3 text-stins">{[c.telefon, c.sursa, `se ocupă ${responsabil}`].filter(Boolean).join(', ')}</p></div>
        <div className="flex gap-3">
          {c.telefon && <a href={`tel:${c.telefon.replace(/\s/g, '')}`} className="buton">Sună</a>}
          <form action={actOfertaDinCerere.bind(null, id)}><button className="buton buton-rosu">Fă ofertă</button></form>
        </div>
      </div>
      {c.stare === 'pierduta' && <p className="mt-8 border-l-2 border-rosu pl-4">Cerere pierdută: {c.motivPierdere}</p>}
      <div className="mt-12 grid gap-x-16 gap-y-14 lg:grid-cols-2">
        <div>
          <section>
            <h2>Discuții</h2>
            <Formular actiune={actNota.bind(null, id)} buton="Adaugă nota" goleste confirmare="Notă adăugată" className="mt-4">
              <Text eticheta="Ce ați discutat" name="text" required />
              <Camp eticheta="Sună din nou pe" name="revenireLa" type="date" className="mt-5 max-w-60" />
            </Formular>
            <ol className="mt-10 border-t">{note.map((n) => <li key={n.id} className="border-b py-4"><p className="whitespace-pre-line">{n.text}</p><p className="mt-1 text-sm text-stins">{n.cine}, {formatMoment(n.la)}</p></li>)}</ol>
          </section>
          {oferte.length > 0 && <section className="mt-14"><h2>Oferte</h2><ul className="mt-4 border-t">{oferte.map((o) => <li key={o.id} className="flex justify-between gap-4 border-b py-3.5"><Link href={`/oferte/${o.id}`} className="hover:underline">{o.titlu}</Link><Stare stare={o.stare} /></li>)}</ul></section>}
        </div>
        <div className="grid content-start gap-14">
          <section><h2 className="mb-5">Datele cererii</h2><FormCerere c={c} clienti={clienti} /></section>
          {c.stare !== 'pierduta' && (
            <section><h2>Închide cererea</h2>
              <Formular actiune={actPierde.bind(null, id)} buton="Marchează pierdută" secundar className="mt-4"><Camp eticheta="De ce s-a pierdut" name="motiv" required /></Formular>
            </section>
          )}
        </div>
      </div>
    </>
  )
}
