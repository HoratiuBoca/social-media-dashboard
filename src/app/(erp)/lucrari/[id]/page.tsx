import type { Metadata } from 'next'
import Link from 'next/link'
import { actActNou, actAnuleazaIncasarea, actAnuleazaLucrarea, actDateLucrare, actIncasare, actReia, actSarcina, actSarcinaNoua, actStergeSarcina } from '@/actions/lucrari'
import { sauNegasit } from '@/actions/baza'
import { Actiune } from '@/components/Actiune'
import { Alege, Camp, Text } from '@/components/campuri'
import { Formular } from '@/components/Formular'
import { Banda } from '@/components/lucrari/Banda'
import { FisaDeLucru } from '@/components/lucrari/FisaDeLucru'
import { FormSarcina } from '@/components/lucrari/FormSarcina'
import { Grafic } from '@/components/lucrari/Grafic'
import { Poze } from '@/components/lucrari/Poze'
import { MutaMontajul, Programare } from '@/components/lucrari/Programare'
import { PiatraOfertei } from '@/components/PiatraOfertei'
import { Semn, Stare } from '@/components/Stare'
import { TrimiteLink } from '@/components/TrimiteLink'
import { adresaPublica } from '@/lib/adresa'
import { azi, formatMoment, formatZi, interval, perioada, ziLunga } from '@/lib/data'
import { poate } from '@/lib/drepturi'
import { formatBani, formatCant, formatSuma, scrieSutimi } from '@/lib/numere'
import { cereUtilizator } from '@/lib/sesiune'
import { linkTraseu, scrieLoc } from '@/lib/traseu'
import { fisaLucrarii, type FisaLucrarii } from '@/servicii/lucrari'
import { listaFluxuri, listaUtilaje, oameni as listaOameni } from '@/servicii/program'
import { listaDepozite } from '@/servicii/stoc'

export const metadata: Metadata = { title: 'Lucrare' }
const NUME_ACT = { ciorna: 'Ciornă', aprobare: 'De aprobat', trimisa: 'Trimis', acceptata: 'Semnat', refuzata: 'Închis' } as const
const MOD = { numerar: 'numerar', card: 'card', transfer: 'transfer' } as const
const Detalii = ({ titlu, children }: { titlu: string; children: React.ReactNode }) => <details className="border-b"><summary className="py-3.5 hover:bg-panou"><span className="legatura">{titlu}</span></summary><div className="pt-1 pb-6">{children}</div></details>

function Starea({ l, zi }: { l: FisaLucrarii; zi: string }) {
  if (l.stare === 'anulata') return <><p className="text-xl font-medium"><Semn fel="taiat">Anulată</Semn></p><p className="mt-1 text-stins">{l.motivAnulare}</p></>
  if (l.stare === 'terminata') return <><p className="text-xl font-medium"><Semn fel="verde">Predată</Semn></p>{l.incheiataLa && <p className="mt-1 text-stins">{formatMoment(l.incheiataLa)}</p>}</>
  if (!l.pasi.length) return <><p className="text-xl font-medium"><Semn fel="jumatate">De programat</Semn></p><p className="mt-1 text-stins">Alege ziua montajului, iar pașii își iau singuri datele.</p></>
  const montaj = l.pasi.findLast((p) => p.fel === 'montaj')
  return (
    <>
      <p className="text-xl font-medium"><Semn fel={l.etapa.intarziata ? 'galben' : l.etapa.pas?.stare === 'inceputa' ? 'rosu' : 'plin'}>{l.etapa.text}{l.etapa.intarziata && ', întârziată'}</Semn></p>
      <Banda pasi={l.pasi} className="mt-4" />
      {montaj && <div className="mt-5"><p className="eticheta">{montaj.nume}</p><p className="text-lg first-letter:uppercase">{montaj.dela === zi ? 'azi' : ziLunga(montaj.dela)}</p>
        <p className="text-stins">{[interval(montaj.ora, montaj.oraPana), montaj.oameni.map((o) => o.nume).join(', ')].filter(Boolean).join(', ')}</p>
        {montaj.confirmare === 'confirmata' && <p className="mt-1"><Semn fel="verde">Confirmat de client</Semn></p>}</div>}
      {l.pasi.filter((p) => p.confirmare === 'alta_zi' && p.stare === 'programata').map((p) => <p key={p.id} className="mt-4 border-l-2 border-galben pl-3">Clientul cere altă zi pentru „{p.nume}”: {p.confirmareMesaj}</p>)}
    </>
  )
}

function Bani({ l, zi }: { l: FisaLucrarii; zi: string }) {
  const b = l.bani!
  const suma = (n: number) => `${formatSuma(n)}`
  return (
    <section className="mt-10 border-t border-linie-tare pt-4">
      <h2>Bani</h2>
      <dl className="cifre mt-3 grid grid-cols-[1fr_auto] gap-y-1.5 [&>dd]:text-right [&>dt]:text-stins">
        <dt>Total cu TVA, {b.moneda}</dt><dd>{suma(b.total)}</dd><dt>Încasat</dt><dd>{suma(b.incasat)}</dd>
        {l.stare === 'deschisa' && b.avansLipsa > 0 && <><dt>Avans cerut</dt><dd>{suma(b.avans)}</dd></>}
      </dl>
      <p className="mt-3 flex items-baseline justify-between border-t pt-3"><span>{b.rest < 0 ? 'Plătit în plus' : 'Rest de plată'}</span><strong className="text-[1.375rem] font-medium">{suma(Math.abs(b.rest))}</strong></p>
      {l.stare === 'deschisa' && b.avansLipsa > 0 && <p className="mt-2"><Semn fel="galben">Din avans lipsesc {suma(b.avansLipsa)}</Semn></p>}
      {b.plati.length > 0 && <ul className="mt-4 border-t">{b.plati.map((p) => <li key={p.id} className={`border-b py-2.5 ${p.anulataLa ? 'text-stins line-through' : ''}`}><span className="flex items-baseline justify-between gap-3"><span>{formatZi(p.data)}, {MOD[p.mod]}</span><span className="cifre">{formatBani(p.bani, p.moneda)}</span></span><span className="flex items-baseline justify-between gap-3 text-sm text-stins"><span>{[p.document, p.cine].filter(Boolean).join(', ')}</span>{p.anulataLa && <span className="no-underline">anulată</span>}</span>
        {!p.anulataLa && <details className="text-sm"><summary className="w-fit text-stins hover:text-text">Anulează</summary><div className="pt-2"><Actiune mic actiune={actAnuleazaIncasarea.bind(null, l.id, p.id)}>Da, anulează încasarea</Actiune></div></details>}</li>)}</ul>}
      {l.stare !== 'anulata' && <Detalii titlu="Notează o încasare"><Formular actiune={actIncasare.bind(null, l.id)} buton="Notează" confirmare="Notată" goleste><div className="grid grid-cols-2 gap-x-5 gap-y-4">
        <Camp eticheta="Suma" name="suma" inputMode="decimal" required /><Alege eticheta="Monedă" name="moneda" defaultValue={b.moneda}><option>RON</option><option>EUR</option></Alege>
        <Camp eticheta="Data" name="data" type="date" max={zi} defaultValue={zi} required /><Alege eticheta="Cum" name="mod" defaultValue="transfer"><option value="transfer">Transfer</option><option value="numerar">Numerar</option><option value="card">Card</option></Alege>
        <Camp eticheta="Document" name="document" className="col-span-2" ajutor="Numărul chitanței sau al ordinului de plată" /></div></Formular></Detalii>}
    </section>
  )
}

export default async function Lucrare({ params }: { params: Promise<{ id: string }> }) {
  const u = await cereUtilizator()
  const { id } = await params
  const l = await sauNegasit(fisaLucrarii(u, id))
  const deschisa = l.stare === 'deschisa', conduce = l.conduce && deschisa, zi = azi()
  const [fluxuri, utilaje, toti, depozite, baza] = await Promise.all([conduce && !l.pasi.length ? listaFluxuri() : [], conduce ? listaUtilaje() : [], conduce ? listaOameni() : [], conduce ? listaDepozite() : [], adresaPublica()])
  const oameni = toti.map((o) => ({ id: o.id, nume: o.nume }))
  const masini = utilaje.map((m) => ({ id: m.id, nume: m.nume }))
  const harta = linkTraseu(null, [{ loc: l.loc, adresa: l.adresa }])
  const montaj = l.pasi.findLast((p) => p.fel === 'montaj')
  const actInLucru = l.acte.find((a) => a.stare === 'ciorna' || a.stare === 'aprobare' || a.stare === 'trimisa')
  const predata = l.pasi.find((p) => p.procesVerbal)
  const vanzari = poate(u.rol, 'vanzari')
  const url = `${baza}/v/${l.cheie}`
  const vizita = l.pasi.find((p) => (p.fel === 'masurare' || p.fel === 'montaj') && p.stare === 'programata')
  return (
    <div className="grid gap-x-14 gap-y-10 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0">
        <p className="cifre text-stins">{l.numar}</p>
        <h1 className="mt-1">{l.titlu}</h1>
        <p className="mt-3 text-stins">{vanzari ? <Link href={`/clienti/${l.client.id}`} className="legatura text-text">{l.client.nume}</Link> : <span className="text-text">{l.client.nume}</span>}{l.adresa && <>, {harta ? <a href={harta} target="_blank" rel="noreferrer" className="legatura">{l.adresa}</a> : l.adresa}</>}</p>
        <p className="mt-1 text-stins">{[l.contact !== l.client.nume && l.contact, l.telefon].filter(Boolean).join(', ')}</p>
        <div className="mt-8 border-t border-linie-tare pt-4 xl:hidden"><Starea l={l} zi={zi} /></div>
        {l.note && <p className="mt-5 max-w-prose border-l-2 border-linie-tare pl-4 whitespace-pre-line">{l.note}</p>}

        {!l.pasi.length && conduce && <div className="mt-12"><Programare lucrareId={id} fluxuri={fluxuri.map(({ id: f, nume, implicit }) => ({ id: f, nume, implicit }))} oameni={oameni} azi={zi} /></div>}
        {l.pasi.length > 0 && (
          <section className="mt-12">
            <h2>Pașii</h2>
            {l.deVerificat.length > 0 && <p className="mt-3 max-w-prose border-l-2 border-galben pl-4">Comanda s-a schimbat după ce {l.deVerificat.length === 1 ? 'pasul' : 'pașii'} {l.deVerificat.map((n) => `„${n}”`).join(', ')} {l.deVerificat.length === 1 ? 'era gata' : 'erau gata'}. Verifică dacă trebuie refăcut ceva.</p>}
            <Grafic pasi={l.pasi} azi={zi} />
            {conduce && <div className="mt-2">
              <Detalii titlu="Schimbă pașii">
                {l.pasi.map((p) => (
                  <details key={p.id} className="border-t"><summary className="flex justify-between gap-6 py-3 hover:bg-panou"><span>{p.nume}</span><span className="cifre text-stins">{p.stare === 'gata' ? 'gata' : perioada(p.dela, p.panaLa)}</span></summary>
                    <div className="max-w-xl pt-2 pb-8">{p.stare === 'gata' ? <Actiune mic actiune={actReia.bind(null, p.id)}>Reia pasul</Actiune> : <FormSarcina key={`${p.dela}${p.zile}`} actiune={actSarcina.bind(null, p.id)} s={p} utilaje={masini} oameni={oameni} azi={zi} />}
                      {p.stare === 'programata' && l.pasi.filter((x) => x.fel === 'montaj').length + (p.fel === 'montaj' ? 0 : 2) > 1 && <div className="mt-5"><Actiune mic actiune={actStergeSarcina.bind(null, p.id)} intreaba={`„${p.nume}” dispare din programul lucrării.`}>Șterge pasul</Actiune></div>}</div>
                  </details>
                ))}
                <details className="border-y"><summary className="py-3"><span className="legatura">Adaugă un pas</span></summary><div className="max-w-xl pt-2 pb-8"><FormSarcina actiune={actSarcinaNoua.bind(null, id)} utilaje={masini} oameni={oameni} azi={zi} /></div></details>
              </Detalii>
            </div>}
          </section>
        )}

        <section className="mt-16"><div className="flex flex-wrap items-baseline justify-between gap-4"><h2>Ce se lucrează</h2>{l.mp > 0 && <span className="cifre text-stins">{formatCant(l.mp)} mp de piatră</span>}</div><FisaDeLucru fisa={l.fisa} /></section>

        <PiatraOfertei id={l.ofertaId} piatra={l.piatra} fixa deschisa={deschisa && vanzari} poateElibera={vanzari} />
        {l.consum.length > 0 && (
          <section className="mt-16"><h2>Piatră consumată</h2>
            <ul className="mt-4 border-t">{l.consum.map((c) => <li key={c.variantaId} className="border-b py-3.5"><p className="flex items-baseline justify-between gap-6"><span className="font-medium">{c.nume}</span><span className="cifre whitespace-nowrap">{formatCant(c.mp)} mp{c.costBani !== null && <span className="text-stins">, {formatBani(c.costBani, 'RON')}</span>}</span></p>
              <p className="mt-1 text-stins">{c.taiate.length > 0 && <>din {c.taiate.map((x, i) => <span key={x.cod}>{i > 0 && ', '}<Link href={`/stoc/${x.cod}`} className="legatura">{x.cod}</Link></span>)}</>}{c.resturi.length > 0 && <>, rămase {c.resturi.map((x, i) => <span key={x}>{i > 0 && ', '}<Link href={`/stoc/${x}`} className="legatura">{x}</Link></span>)}</>}</p></li>)}</ul>
          </section>
        )}
        <section className="mt-16"><h2 className="mb-4">Poze</h2><Poze lucrareId={id} sarcinaId={null} poze={l.poze.map(({ cineId, sarcinaId: _, ...p }) => ({ ...p, aMea: l.conduce || cineId === u.id }))} /></section>
        <section className="mt-16 border-t pt-8"><h2>Istoric</h2><ol className="mt-3">{l.istoric.map((p) => <li key={p.id} className="border-b py-2.5">{p.mesaj}<span className="block text-sm text-stins">{p.cine ?? 'clientul'}, {formatMoment(p.la)}</span></li>)}</ol></section>
      </div>

      <aside aria-label="Starea lucrării" className="border-linie-tare xl:border-t xl:pt-4">
        <div className="max-xl:hidden"><Starea l={l} zi={zi} /></div>
        {predata && <div className="mt-5 grid gap-3">{predata.procesVerbal!.nume && <p className="text-stins">A semnat {predata.procesVerbal!.nume}.</p>}<a className="buton" href={`/lucrari/${id}/pv`} target="_blank">Procesul-verbal</a></div>}
        {conduce && montaj?.stare === 'programata' && <div className="mt-5 border-t"><Detalii titlu="Mută montajul"><MutaMontajul key={montaj.dela} lucrareId={id} montaj={montaj.dela} azi={zi} /></Detalii></div>}
        {conduce && vizita && <div className="mt-8"><TrimiteLink secundar eticheta="Linkul prin care clientul confirmă ziua" url={url} telefon={l.telefon || l.client.telefon} email={l.client.email} subiect={`Programare ${l.numar}`}
          mesaj={`Bună ziua, v-am programat pentru ${vizita.nume.toLocaleLowerCase('ro')} ${ziLunga(vizita.dela)}${vizita.ora ? `, ${interval(vizita.ora, vizita.oraPana)}` : ''}. Vă rugăm să confirmați aici: ${url}`} /></div>}
        {l.bani && <Bani l={l} zi={zi} />}
        {l.conduce && (
          <section className="mt-10 border-t border-linie-tare pt-4"><h2>Comanda</h2>
            <ul className="mt-3 border-t"><li className="flex items-baseline justify-between gap-3 border-b py-2.5"><Link href={`/oferte/${l.ofertaId}`} className="hover:underline">Oferta semnată<span className="cifre block text-sm text-stins">{l.numarOferta}</span></Link><Stare stare="acceptata" text="Semnată" /></li>
              {l.acte.map((a) => <li key={a.id} className="flex items-baseline justify-between gap-3 border-b py-2.5"><Link href={`/oferte/${a.id}`} className="hover:underline">Act adițional {a.nr}<span className="cifre block text-sm text-stins">{a.numar}</span></Link><Stare stare={a.stare} text={NUME_ACT[a.stare]} /></li>)}</ul>
            {deschisa && !actInLucru && <div className="mt-4"><Actiune actiune={actActNou.bind(null, id)}>Schimbă comanda</Actiune><p className="mt-2 text-sm text-stins">Se face printr-un act adițional, pe care îl semnează clientul.</p></div>}
          </section>
        )}
        {conduce && (
          <section className="mt-10 border-t border-linie-tare"><Detalii titlu="Datele lucrării"><Formular actiune={actDateLucrare.bind(null, id)} buton="Salvează" secundar><div className="grid gap-4">
            <Text eticheta="Adresa montajului" name="adresa" rows={2} defaultValue={l.adresa} /><div className="grid grid-cols-2 gap-x-5"><Camp eticheta="Pe cine suni" name="contact" defaultValue={l.contact} /><Camp eticheta="Telefon" name="telefon" defaultValue={l.telefon} /></div>
            <Camp eticheta="Locul pe hartă" name="harta" defaultValue={l.loc ? scrieLoc(l.loc) : ''} ajutor="Coordonate sau linkul lung din Google Maps. Se poate salva și de pe telefon, la fața locului." />
            <Alege eticheta="Atelier" name="depozitId" defaultValue={l.depozitId ?? ''}><option value="">Neales</option>{depozite.map((d) => <option key={d.id} value={d.id}>{d.nume}</option>)}</Alege>
            <Camp eticheta="Avans cerut, %" name="avans" inputMode="decimal" defaultValue={scrieSutimi(l.avansBp)} /><Text eticheta="Notă pentru atelier și montaj" name="note" rows={3} defaultValue={l.note} /></div></Formular></Detalii>
            <Detalii titlu="Anulează lucrarea"><Formular actiune={actAnuleazaLucrarea.bind(null, id)} buton="Anulează lucrarea" secundar><Camp eticheta="De ce" name="motiv" required ajutor="Plăcile rezervate se eliberează. Nu se poate întoarce." /></Formular></Detalii>
          </section>
        )}
        <p className="mt-8 text-sm text-stins">Responsabil: {l.responsabil.nume}{l.responsabil.telefon && <>, <a href={`tel:${l.responsabil.telefon.replace(/\s/g, '')}`} className="legatura">{l.responsabil.telefon}</a></>}</p>
      </aside>
    </div>
  )
}
