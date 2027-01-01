import type { Metadata } from 'next'
import Link from 'next/link'
import { actCosturi, actIncheie, actReceptie, actSosire } from '@/actions/achizitii'
import { sauNegasit } from '@/actions/baza'
import { Actiune } from '@/components/Actiune'
import { Alege, Bifa, Camp } from '@/components/campuri'
import { Formular } from '@/components/Formular'
import { dimensiuni } from '@/components/Placa'
import { StareaComenzii } from '@/components/Stare'
import { azi, formatMoment, formatZi } from '@/lib/data'
import { poate } from '@/lib/drepturi'
import { formatBani, formatCant, formatCurs, mmInCm, numara, scrieSutimi } from '@/lib/numere'
import { cerePagina } from '@/lib/sesiune'
import { fisaComanda, listaFurnizori } from '@/servicii/achizitii'
import { pietreCatalog } from '@/servicii/catalog'
import { listaDepozite } from '@/servicii/stoc'
import { EditorComanda } from '../EditorComanda'

export const metadata: Metadata = { title: 'Comandă la furnizor' }

export default async function Comanda({ params }: { params: Promise<{ id: string }> }) {
  const u = await cerePagina('stoc')
  const { id } = await params
  const c = await sauNegasit(fisaComanda(u, id))
  const costuri = poate(u.rol, 'costuri'), achizitii = poate(u.rol, 'achizitii')
  const asteapta = c.stare === 'trimisa' || c.stare === 'partiala'
  const [depozite, furnizori, pietre] = await Promise.all([listaDepozite(), c.stare === 'ciorna' ? listaFurnizori() : [], c.stare === 'ciorna' ? pietreCatalog() : []])
  const istoric = <section className="max-w-2xl"><h2>Istoric</h2><ol className="mt-3 border-t">{c.istoric.map((i) => <li key={i.id} className="border-b py-2.5">{i.mesaj}<span className="block text-sm text-stins">{i.cine}, {formatMoment(i.la)}</span></li>)}</ol></section>
  const cap = <><p className="cifre text-stins">{c.numar}</p><h1 className="mt-1">{c.furnizor.nume}</h1></>

  if (c.stare === 'ciorna' && achizitii) return (
    <>{cap}<div className="mt-10"><EditorComanda key={id} id={id} furnizori={furnizori.map((f) => ({ id: f.id, nume: f.nume, moneda: f.moneda }))} depozite={depozite} pietre={pietre} curs={c.curs}
      comanda={{ furnizorId: c.furnizorId, depozitId: c.depozitId, moneda: c.moneda, curs: c.curs, consignatie: c.consignatie, sosireLa: c.sosireLa ?? '', note: c.note, linii: c.linii.map((l) => ({ k: l.id, variantaId: l.variantaId, fel: l.fel, lungimeMm: l.lungimeMm, latimeMm: l.latimeMm, bucati: l.bucati, pretBani: l.pretBani })) }} /></div>
      <div className="mt-10 max-w-[13rem]"><Actiune actiune={actIncheie.bind(null, id)} intreaba={`Comanda ${c.numar} se anulează. Rămâne în listă, la cele încheiate.`}>Anulează comanda</Actiune></div><div className="mt-16">{istoric}</div></>
  )

  const total = c.linii.reduce((a, l) => a + (l.valoareBani ?? 0), 0)
  const ramase = c.linii.filter((l) => l.bucati > l.primite)
  return (
    <div className="grid gap-x-16 gap-y-10 xl:grid-cols-[minmax(0,1fr)_19rem] xl:grid-rows-[auto_1fr]">
      <div className="min-w-0">
        {cap}
        <div className="mt-10 overflow-x-auto"><table className="tabel min-w-[40rem]"><thead><tr><th>Piatra</th><th className="dr">Dimensiuni, cm</th><th className="dr">Sosite</th><th className="dr">mp</th>{costuri && <><th className="dr">{c.moneda}/mp</th><th className="dr">Valoare</th></>}</tr></thead>
          <tbody>{c.linii.map((l) => <tr key={l.id}><td>{l.nume}{l.fel === 'dale' && <span className="text-stins">, dale</span>}</td><td className="dr whitespace-nowrap">{dimensiuni(l)}</td><td className="dr whitespace-nowrap">{l.primite} din {l.bucati}</td><td className="dr">{formatCant(l.mp)}</td>{costuri && <><td className="dr">{scrieSutimi(l.pretBani)}</td><td className="dr whitespace-nowrap">{formatBani(l.valoareBani!, c.moneda)}</td></>}</tr>)}</tbody>
          {costuri && <tfoot><tr><td colSpan={5}>Total</td><td className="dr text-lg font-medium whitespace-nowrap">{formatBani(total, c.moneda)}</td></tr></tfoot>}</table></div>
      </div>

      <aside aria-label="Starea comenzii" className="border-t border-linie-tare pt-4 xl:sticky xl:top-24 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:self-start">
        <p className="text-xl font-medium"><StareaComenzii stare={c.stare} /></p>
        <p className="mt-1 text-stins">{asteapta ? (c.sosireLa ? `Sosește ${formatZi(c.sosireLa)} la ${c.depozit.nume}` : `Fără dată de sosire, la ${c.depozit.nume}`) : c.depozit.nume}{c.consignatie && ', în consignație'}</p>
        {costuri && c.moneda === 'EUR' && <p className="text-stins">Curs {formatCurs(c.curs)}</p>}
        <p className="mt-4">{[c.furnizor.contact, c.furnizor.telefon].filter(Boolean).join(', ')}{c.furnizor.email && <a href={`mailto:${c.furnizor.email}?subject=${encodeURIComponent(c.numar)}`} className="block"><span className="legatura">{c.furnizor.email}</span></a>}</p>
        {c.note && <p className="mt-4 whitespace-pre-line text-stins">{c.note}</p>}
        <div className="mt-6 grid gap-3">{achizitii && <a className="buton" href={`/achizitii/${id}/pdf`} target="_blank">Vezi PDF</a>}
          {achizitii && asteapta && <Actiune actiune={actIncheie.bind(null, id)} intreaba={c.stare === 'partiala' ? 'Comanda se închide cu ce a sosit până acum. Restul nu se mai așteaptă.' : `Comanda ${c.numar} se anulează. Anunță și furnizorul, aplicația nu îi trimite nimic.`}>{c.stare === 'partiala' ? 'Închide cu ce a sosit' : 'Anulează comanda'}</Actiune>}</div>
        {achizitii && asteapta && <Formular actiune={actSosire.bind(null, id)} buton="Schimbă data" secundar className="mt-8 border-t pt-4"><Camp eticheta="Sosire estimată" name="sosireLa" type="date" defaultValue={c.sosireLa ?? ''} /></Formular>}
      </aside>

      <div className="grid min-w-0 content-start gap-16">

        {asteapta && ramase.length > 0 && (
          <section>
            <h2>Recepție</h2>
            <p className="mt-1 text-stins">Scrie ce a sosit și măsoară plăcile. Dacă diferă de comandă, schimbă dimensiunile aici. Ce nu a venit lasă gol.</p>
            <Formular actiune={actReceptie.bind(null, id)} buton="Pune în stoc" confirmare="Marfa este în stoc" className="mt-6" key={c.receptii.length}>
              <div className="grid grid-cols-2 gap-x-8 gap-y-5 md:grid-cols-3"><Camp eticheta="Avizul sau factura" name="document" className="col-span-2 md:col-span-1" /><Camp eticheta="Data" name="data" type="date" max={azi()} defaultValue={azi()} required /><Alege eticheta="Depozitul" name="depozitId" defaultValue={c.depozitId}>{depozite.map((d) => <option key={d.id} value={d.id}>{d.nume}</option>)}</Alege></div>
              <ul className="mt-8 border-t">{ramase.map((l) => (
                <li key={l.id} className="border-b py-5"><p className="font-medium">{l.nume}</p>
                  <div className="mt-3 grid grid-cols-3 gap-x-6 gap-y-4 md:grid-cols-5"><Camp eticheta={`Bucăți, din ${l.bucati - l.primite}`} name={`bucati_${l.id}`} inputMode="numeric" /><Camp eticheta="Lungime, cm" name={`lungime_${l.id}`} inputMode="decimal" defaultValue={mmInCm(l.lungimeMm)} /><Camp eticheta="Lățime, cm" name={`latime_${l.id}`} inputMode="decimal" defaultValue={mmInCm(l.latimeMm)} /><Camp eticheta="Raft" name={`raft_${l.id}`} /><Camp eticheta="Bloc sau lot" name={`lot_${l.id}`} className="col-span-2 md:col-span-1" /></div></li>
              ))}</ul>
            </Formular>
          </section>
        )}

        {c.receptii.length > 0 && (
          <section><h2>Ce a sosit</h2>
            <div className="mt-4 border-t">{c.receptii.map((r) => (
              <div key={r.id} className="border-b py-5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2"><p><span className="text-lg font-medium">{r.numar}</span><span className="text-stins">, {formatZi(r.data)}{r.document && `, ${r.document}`}, primită de {r.cine}</span></p><a href={`/stoc/etichete?coduri=${r.coduri.join(',')}`} target="_blank" className="legatura">Tipărește {r.coduri.length === 1 ? 'eticheta' : numara(r.coduri.length, '', 'etichete')}</a></div>
                <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1">{r.coduri.slice(0, 60).map((k) => <Link key={k} href={`/stoc/${k}`} className="legatura">{k}</Link>)}{r.coduri.length > 60 && <span className="text-stins">și încă {r.coduri.length - 60}</span>}</p>
                {costuri && <details className="mt-4"><summary><span className="legatura">{r.transportBani ? `Transport ${formatBani(r.transportBani, 'RON')}, curs ${formatCurs(r.curs)}` : 'Adaugă transportul și cursul din factură'}</span></summary>
                  <Formular actiune={actCosturi.bind(null, r.id)} buton="Refă costul" confirmare="Cost refăcut" secundar className="mt-4 max-w-xl"><div className="grid grid-cols-2 gap-x-8 gap-y-5"><Camp eticheta="Transport, lei fără TVA" name="transport" inputMode="decimal" defaultValue={r.transportBani ? scrieSutimi(r.transportBani) : ''} ajutor="Se împarte la metri pătrați" /><Camp eticheta="Lei pentru un euro" name="curs" inputMode="decimal" defaultValue={formatCurs(r.curs)} /><Bifa eticheta="Pune costul nou și în catalog, pentru ofertele viitoare" name="inCatalog" defaultChecked className="col-span-2" /></div></Formular></details>}
              </div>
            ))}</div></section>
        )}
        {istoric}
      </div>
    </div>
  )
}
