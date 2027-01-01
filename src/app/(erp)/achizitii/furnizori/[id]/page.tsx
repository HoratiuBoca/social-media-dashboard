import type { Metadata } from 'next'
import Link from 'next/link'
import { sauNegasit } from '@/actions/baza'
import { dimensiuni } from '@/components/Placa'
import { StareaComenzii, StareaPlacii } from '@/components/Stare'
import { poate } from '@/lib/drepturi'
import { formatBani, formatCant } from '@/lib/numere'
import { cerePagina } from '@/lib/sesiune'
import { suprafataMm2, valoareBani } from '@/lib/stoc'
import { fisaFurnizor } from '@/servicii/achizitii'
import { FormFurnizor } from '../FormFurnizor'

export const metadata: Metadata = { title: 'Furnizor' }
export default async function Furnizor({ params }: { params: Promise<{ id: string }> }) {
  const u = await cerePagina('stoc')
  const { id } = await params
  const { furnizor: f, comenzi, consignatie } = await sauNegasit(fisaFurnizor(u, id))
  const costuri = poate(u.rol, 'costuri')
  const folosite = consignatie.filter((p) => p.stare !== 'stoc')
  const dePlata = folosite.reduce((a, p) => a + valoareBani(suprafataMm2(p), p.costMpBani ?? 0), 0)
  return (
    <>
      <p className="text-stins">Furnizor{f.tara && `, ${f.tara}`}</p><h1 className="mt-1">{f.nume}</h1>
      <div className="mt-12 grid gap-x-16 gap-y-14 lg:grid-cols-[3fr_2fr]">
        <div className="grid content-start gap-14">
          <section><h2>Comenzi</h2>{comenzi.length === 0 ? <p className="mt-3 text-stins">Nicio comandă încă.</p> : <ul className="mt-4 border-t">{comenzi.map((c) => <li key={c.id} className="border-b"><Link href={`/achizitii/${c.id}`} className="grid grid-cols-[1fr_auto] gap-x-6 py-3.5 hover:bg-panou"><span className="font-medium">{c.numar}</span><span className="justify-self-end"><StareaComenzii stare={c.stare} /></span><span className="text-stins">{c.pietre}</span><span className="cifre text-right text-stins">{formatCant(c.mp)} mp{c.valoareBani !== null && `, ${formatBani(c.valoareBani, c.moneda)}`}</span></Link></li>)}</ul>}</section>
          {consignatie.length > 0 && <section><h2>Marfă în consignație</h2><p className="mt-1 text-stins">{folosite.length ? `${folosite.length === 1 ? 'O bucată a fost folosită și trebuie plătită' : `${folosite.length} bucăți au fost folosite și trebuie plătite`}${costuri ? `: ${formatBani(dePlata, 'RON')}` : ''}.` : 'Toată este încă în curte, nimic de plătit.'}</p>
            <ul className="mt-4 border-t">{consignatie.map((p) => <li key={p.cod} className="grid grid-cols-[1fr_auto] gap-x-6 border-b py-3"><Link href={`/stoc/${p.cod}`} className="font-medium hover:underline">{p.cod}</Link><span className="justify-self-end"><StareaPlacii stare={p.stare} /></span><span className="text-stins">{p.nume}, {dimensiuni(p)}</span><span className="cifre text-right text-stins">{formatCant(p.mp)} mp</span></li>)}</ul></section>}
        </div>
        <section><h2 className="mb-5">Date</h2>{poate(u.rol, 'achizitii') ? <FormFurnizor f={f} /> : <p>{[f.contact, f.telefon, f.email, f.adresa].filter(Boolean).join(', ')}</p>}</section>
      </div>
    </>
  )
}
