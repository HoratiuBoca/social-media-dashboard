import type { Metadata } from 'next'
import Link from 'next/link'
import { actPretSpecial, actStergePretSpecial } from '@/actions/clienti'
import { actOfertaNoua } from '@/actions/oferte'
import { sauNegasit } from '@/actions/baza'
import { Alege, Camp } from '@/components/campuri'
import { Formular } from '@/components/Formular'
import { Stare } from '@/components/Stare'
import { formatMoment, formatZi } from '@/lib/data'
import { poate } from '@/lib/drepturi'
import { formatBani } from '@/lib/numere'
import { cereUtilizator } from '@/lib/sesiune'
import { toateVariantele } from '@/servicii/catalog'
import { fisaClient, listaNiveluri } from '@/servicii/clienti'
import { numeVarianta } from '@/servicii/oferte'
import { FormClient } from '../FormClient'

export const metadata: Metadata = { title: 'Client' }
export default async function Client({ params }: { params: Promise<{ id: string }> }) {
  const u = await cereUtilizator()
  const { id } = await params
  const preturi = poate(u.rol, 'catalog')
  const [{ client: c, oferte, speciale, istoric }, niveluri, variante] = await Promise.all([sauNegasit(fisaClient(u, id)), listaNiveluri(), preturi ? toateVariantele() : []])
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div><h1>{c.nume}</h1><p className="mt-3 text-stins">{[c.contact, c.telefon, c.localitate].filter(Boolean).join(', ')}</p></div>
        <form action={actOfertaNoua.bind(null, id)}><button className="buton buton-rosu">Ofertă nouă</button></form>
      </div>
      <div className="mt-12 grid gap-x-16 gap-y-14 lg:grid-cols-2">
        <div className="grid content-start gap-14">
          <section><h2>Oferte</h2>
            {oferte.length === 0 ? <p className="mt-3 text-stins">Nicio ofertă pentru acest client.</p> : <ul className="mt-4 border-t">{oferte.map((o) => (
              <li key={o.id} className="grid grid-cols-[1fr_auto] gap-x-6 border-b py-3.5"><Link href={`/oferte/${o.id}`} className="font-medium hover:underline">{o.titlu}</Link><span className="cifre">{formatBani(o.totalBani, o.moneda)}</span><span className="cifre text-stins">{o.numar}</span><span className="text-right text-[0.95rem]"><Stare stare={o.stare} /></span></li>
            ))}</ul>}
          </section>
          <section><h2>Prețuri speciale</h2>
            {speciale.length === 0 ? <p className="mt-3 text-stins">Clientul are prețurile nivelului său.</p> : <ul className="mt-4 border-t">{speciale.map((p) => (
              <li key={p.variantaId} className="flex flex-wrap items-baseline justify-between gap-x-6 border-b py-3.5"><span>{numeVarianta(p.produs, p)}<span className="block text-[0.95rem] text-stins">{p.pana ? `până la ${formatZi(p.pana)}` : 'fără termen'}</span></span>
                <span className="cifre flex items-baseline gap-4">{formatBani(p.bani, p.moneda)}/{p.unitate.toLowerCase()}{preturi && <form action={actStergePretSpecial.bind(null, id, p.variantaId)}><button className="legatura text-[0.95rem]">Șterge</button></form>}</span></li>
            ))}</ul>}
            {preturi && (
              <Formular actiune={actPretSpecial.bind(null, id)} buton="Pune prețul" secundar goleste className="mt-6">
                <div className="grid gap-x-6 gap-y-5 sm:grid-cols-[1fr_7rem]">
                  <Alege eticheta="Material sau serviciu" name="variantaId" className="sm:col-span-2" defaultValue=""><option value="" disabled>Alege din catalog</option>{variante.map((v) => <option key={v.id} value={v.id}>{v.nume}</option>)}</Alege>
                  <Camp eticheta="Preț fără TVA" name="bani" inputMode="decimal" />
                  <Alege eticheta="Monedă" name="moneda"><option>RON</option><option>EUR</option></Alege>
                  <Camp eticheta="Valabil până la" name="pana" type="date" ajutor="Gol înseamnă fără termen" />
                </div>
              </Formular>
            )}
          </section>
          {istoric.length > 0 && <section><h2>Istoric</h2><ol className="mt-4 border-t">{istoric.map((i, n) => <li key={n} className="border-b py-3">{i.mesaj}<span className="block text-sm text-stins">{i.cine}, {formatMoment(i.la)}</span></li>)}</ol></section>}
        </div>
        <section><h2 className="mb-5">Date</h2><FormClient c={c} niveluri={niveluri} poateNivel={preturi} /></section>
      </div>
    </>
  )
}
