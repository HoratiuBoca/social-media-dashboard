import type { Metadata } from 'next'
import { sauNegasit } from '@/actions/baza'
import { Sigla } from '@/components/Sigla'
import { OfertaDeschisa } from '@/components/Semneaza'
import { VedereOferta } from '@/components/VedereOferta'
import { formatMoment, formatZi } from '@/lib/data'
import { documentPublic } from '@/servicii/oferte'

export const metadata: Metadata = { title: { absolute: 'Marmorex, pentru dumneavoastră' } }
export default async function OfertaClient({ params }: { params: Promise<{ cheie: string }> }) {
  const { cheie } = await params
  const { document: d, stare, semnatura } = await sauNegasit(documentPublic(cheie))
  const mesaj = (d.act ? {
    deschisa: '', acceptata: 'Actul adițional este semnat. Vă mulțumim.', refuzata: 'Actul adițional a fost închis. Comanda semnată rămâne valabilă.',
    expirata: `Propunerea a expirat pe ${formatZi(d.valabilaPana)}. Sunați-ne pentru una actualizată.`, revizuire: 'Pregătim o versiune nouă a actului adițional. O veți vedea aici.',
  } : {
    deschisa: '', acceptata: 'Oferta a fost acceptată. Vă mulțumim.', refuzata: 'Oferta a fost închisă. Sunați-ne dacă doriți una nouă.',
    expirata: `Oferta a expirat pe ${formatZi(d.valabilaPana)}. Sunați-ne pentru una actualizată.`, revizuire: 'Pregătim o versiune nouă a ofertei. O veți vedea aici.',
  })[stare]
  return (
    <div className="mx-auto max-w-[72rem] px-[clamp(1rem,3.4vw,3rem)] pb-24">
      <header className="flex h-20 items-center justify-between border-b"><Sigla className="h-[1.35rem]" /><a href={`/o/${cheie}/pdf`} target="_blank" className="legatura">Descărcați PDF</a></header>
      <main>
        <div className="grid gap-x-14 gap-y-6 py-12 md:grid-cols-[1fr_18rem] md:items-end">
          <div><p className="text-stins">{d.act ? `Act adițional ${d.act.nr} pentru ${d.client.nume}` : `Ofertă pentru ${d.client.nume}`}</p><h1 className="mt-2">{d.titlu}</h1>{d.santier && <p className="mt-3 text-stins">{d.santier}</p>}</div>
          <p className="text-[0.975rem] text-stins">{d.agent.nume} se ocupă de lucrare.{d.agent.telefon && <><br /><a className="legatura cifre text-text" href={`tel:${d.agent.telefon.replace(/\s/g, '')}`}>{d.agent.telefon}</a></>}<br /><span className="cifre">{d.numar}{d.versiune > 1 && `, versiunea ${d.versiune}`}, {formatZi(d.data)}</span></p>
        </div>
        {mesaj && <p role="status" className={`mb-10 border-l-2 pl-4 text-lg ${stare === 'acceptata' ? 'border-verde' : 'border-rosu'}`}>{mesaj}{semnatura && <span className="block text-base text-stins">Semnat{d.act ? '' : 'ă'} de {semnatura.nume}, {formatMoment(new Date(semnatura.la))}</span>}</p>}
        {stare === 'deschisa' ? <OfertaDeschisa cheie={cheie} d={d} /> : <VedereOferta d={d} />}
      </main>
      <footer className="mt-20 border-t pt-6 text-sm text-stins">{[d.firma.nume, d.firma.cif && `CIF ${d.firma.cif}`, d.firma.regCom, d.firma.adresa, d.firma.telefon].filter(Boolean).join(', ')}</footer>
    </div>
  )
}
