import type { Metadata } from 'next'
import Link from 'next/link'
import { actPorneste, actRenuntaLaAct } from '@/actions/lucrari'
import { actAccepta, actRefuza, actRevizuieste } from '@/actions/oferte'
import { sauNegasit } from '@/actions/baza'
import { Actiune } from '@/components/Actiune'
import { Camp } from '@/components/campuri'
import { Editor } from '@/components/editor/Editor'
import { Formular } from '@/components/Formular'
import { Stare } from '@/components/Stare'
import { PiatraOfertei } from '@/components/PiatraOfertei'
import { TrimiteLink } from '@/components/TrimiteLink'
import { db } from '@/db'
import { VedereOferta } from '@/components/VedereOferta'
import { adresaPublica } from '@/lib/adresa'
import { formatMoment } from '@/lib/data'
import { poate } from '@/lib/drepturi'
import { cereUtilizator } from '@/lib/sesiune'
import { calculeazaOferta } from '@/lib/oferta/calcul'
import { comandaInVigoare } from '@/servicii/acte'
import { listaClienti } from '@/servicii/clienti'
import { lucrareaOfertei } from '@/servicii/lucrari'
import { catalogOferta, documentIntern, incarcaOferta, limitaReducere } from '@/servicii/oferte'
import { alertaOferta, istoricOferta } from '@/servicii/panou'
import { piatraOfertei } from '@/servicii/stoc'

export const metadata: Metadata = { title: 'Ofertă' }

export default async function Oferta({ params }: { params: Promise<{ id: string }> }) {
  const u = await cereUtilizator()
  const { id } = await params
  const o = await sauNegasit(incarcaOferta(u, id))
  const lucrare = await lucrareaOfertei(o)
  // Când lucrarea e pornită, piatra se urmărește în ea.
  const [{ pasi, versiuni }, piatra] = await Promise.all([istoricOferta(id), o.stare === 'refuzata' || lucrare ? [] : piatraOfertei(o)])
  const stoc = <PiatraOfertei id={id} piatra={piatra} fixa={o.stare === 'acceptata'} deschisa={o.stare !== 'refuzata'} />
  const istoric = (
    <section className="mt-20 grid gap-x-14 gap-y-10 border-t pt-8 md:grid-cols-2">
      <div><h2>Istoric</h2><ol className="mt-3">{pasi.map((p) => <li key={p.id} className="border-b py-2.5">{p.mesaj}<span className="block text-sm text-stins">{p.cine ?? 'clientul'}, {formatMoment(p.la)}</span></li>)}</ol></div>
      {versiuni.length > 0 && <div><h2>Versiuni trimise</h2><ul className="mt-3">{versiuni.map((v) => <li key={v.versiune} className="flex justify-between gap-4 border-b py-2.5"><span>Versiunea {v.versiune}<span className="block text-sm text-stins">{formatMoment(v.trimisaLa)}{v.semnatDe && `, semnată de ${v.semnatDe}`}</span></span><a href={`/oferte/${id}/pdf?v=${v.versiune}`} target="_blank" className="legatura self-center">PDF</a></li>)}</ul></div>}
    </section>
  )

  if (o.stare === 'ciorna' || (o.stare === 'aprobare' && poate(u.rol, 'aproba_discount'))) {
    const [catalog, clienti, limita, comanda] = await Promise.all([catalogOferta(u, id), o.actPentru ? [] : listaClienti(), limitaReducere(u, o), o.actPentru ? comandaInVigoare(db, o.actPentru) : null])
    return (
      <>
        <Editor key={id} catalog={catalog} costuri={poate(u.rol, 'costuri')} limitaBp={limita}
          oferta={{ id, numar: o.numar, versiune: o.versiune, rev: o.rev, stare: o.stare, titlu: o.titlu, santier: o.santier, note: o.note, valabilaPana: o.valabilaPana, discountBp: o.discountBp, clientId: o.clientId, curs: o.curs, moneda: o.moneda, cotaTvaBp: o.cotaTvaBp, preturiCuTva: o.preturiCuTva, corp: o.corp }} clienti={clienti.map((c) => ({ id: c.id, nume: c.nume }))}
          act={comanda ? { nr: o.actNr!, lucrareId: o.actPentru!, lucrare: comanda.numar, inainteBani: calculeazaOferta(comanda.o.corp, comanda.o).totalBani } : undefined} />
        {stoc}{istoric}
      </>
    )
  }

  const { document: d, semnatura } = await documentIntern(u, id)
  const { alerta, zile } = alertaOferta(o)
  const url = `${await adresaPublica()}/o/${o.cheie}`
  const mesaj = d.act ? `Bună ziua, aici găsiți schimbarea cerută la comanda pentru ${d.titlu}: ${url}` : `Bună ziua, aici găsiți oferta ${d.numar} pentru ${d.titlu}: ${url}`
  const deReluat = o.stare === 'trimisa' || (o.stare === 'refuzata' && !o.actPentru)
  return (
    <div className="grid gap-x-14 gap-y-10 xl:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0">
        <p className="cifre text-stins">{d.act && lucrare && <>Act adițional {d.act.nr} la lucrarea <Link href={`/lucrari/${lucrare.id}`} className="legatura text-text">{lucrare.numar}</Link>, </>}{o.numar}{o.versiune > 1 && `, versiunea ${o.versiune}`}</p>
        <h1 className="mt-1">{d.titlu}</h1>
        <p className="mt-3 mb-10 text-stins"><Link href={`/clienti/${o.clientId}`} className="legatura text-text">{d.client.nume}</Link>{d.santier && `, ${d.santier}`}</p>
        <VedereOferta d={d} />{stoc}{istoric}
      </div>
      <aside aria-label="Starea ofertei" className="order-first border-t border-linie-tare pt-4 xl:sticky xl:top-24 xl:order-none xl:self-start">
        <p className="text-xl font-medium"><Stare stare={o.stare} alerta={alerta} /></p>
        {o.stare === 'trimisa' && <p className="mt-1 text-stins">{zile === 0 ? 'Trimisă azi' : zile === 1 ? 'Fără răspuns de o zi' : `Fără răspuns de ${zile} zile`}</p>}
        {o.stare === 'refuzata' && <p className="mt-1 text-stins">{o.motivRefuz}</p>}
        {o.stare === 'aprobare' && <p className="mt-1 text-stins">Un manager trebuie să aprobe reducerea.</p>}
        {semnatura && <div className="mt-4"><p className="text-stins">Semnat{o.actPentru ? '' : 'ă'} de {semnatura.nume}, {formatMoment(new Date(semnatura.la))}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={semnatura.imagine} alt={`Semnătura: ${semnatura.nume}`} className="mt-3 w-full bg-[#faf8f4]" /></div>}
        <div className="mt-6 grid gap-3">
          {o.stare === 'acceptata' && !o.actPentru && (lucrare ? <Link className="buton buton-rosu" href={`/lucrari/${lucrare.id}`}>Vezi lucrarea</Link> : <Actiune actiune={actPorneste.bind(null, id)}>Pornește lucrarea</Actiune>)}
          {o.stare === 'acceptata' && o.actPentru && <Link className="buton buton-rosu" href={`/lucrari/${o.actPentru}`}>Vezi lucrarea</Link>}
          {o.stare === 'trimisa' && <TrimiteLink url={url} mesaj={mesaj} subiect={`${d.act ? 'Act adițional' : 'Oferta'} ${d.numar}`} telefon={d.client.telefon} email={d.client.email} />}
          <div className="grid grid-cols-2 gap-3 [&>*:only-child]:col-span-2"><a className="buton" href={`/oferte/${id}/pdf`} target="_blank">Vezi PDF</a>{deReluat && <Actiune actiune={actRevizuieste.bind(null, id)}>Revizuiește</Actiune>}</div>
          {o.stare === 'acceptata' && !o.actPentru && <a className="buton" href={`/oferte/${id}/saga`} download>Fișier de probă pentru Saga</a>}
        </div>
        {o.stare === 'trimisa' && <div className="mt-8 border-t pt-4"><p className="mb-3 text-stins">A răspuns la telefon?</p><Actiune actiune={actAccepta.bind(null, id)}>A acceptat</Actiune><details className="mt-4"><summary><span className="legatura">A refuzat</span></summary><Formular actiune={actRefuza.bind(null, id)} buton="Marchează refuzată" secundar className="mt-4"><Camp eticheta="De ce" name="motiv" required /></Formular></details>{o.actPentru && <div className="mt-6"><Actiune actiune={actRenuntaLaAct.bind(null, id, o.actPentru)} intreaba="Linkul trimis clientului nu va mai putea fi semnat. Comanda rămâne cum a fost semnată.">Renunță la act</Actiune></div>}</div>}
      </aside>
    </div>
  )
}
