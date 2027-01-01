import type { Metadata } from 'next'
import Link from 'next/link'
import { actVarianta } from '@/actions/catalog'
import { sauNegasit } from '@/actions/baza'
import { Alege, Bifa, Camp } from '@/components/campuri'
import { Formular } from '@/components/Formular'
import { formatMoment, formatZi } from '@/lib/data'
import { poate } from '@/lib/drepturi'
import { formatBani, formatCant, mmInCm, scrieSutimi } from '@/lib/numere'
import { cerePagina } from '@/lib/sesiune'
import { fisaProdus, listaProduse } from '@/servicii/catalog'
import { listaNiveluri } from '@/servicii/clienti'
import { numeVarianta } from '@/servicii/oferte'
import { inDrum, stocLiber } from '@/servicii/stoc'
import { FormProdus } from '../FormProdus'

export const metadata: Metadata = { title: 'Catalog' }
type Fisa = Awaited<ReturnType<typeof fisaProdus>>

function FormVarianta({ produsId, unitate, v, niveluri }: { produsId: string; unitate: string; v?: Fisa['variante'][number]; niveluri: { id: string; nume: string }[] }) {
  return (
    <Formular actiune={actVarianta.bind(null, produsId, v?.id ?? null)} buton={v ? 'Salvează prețurile' : 'Adaugă varianta'} secundar goleste={!v}>
      <div className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4">
        <Camp eticheta="Grosime, cm" name="grosime" inputMode="decimal" defaultValue={v?.grosimeMm ? mmInCm(v.grosimeMm) : ''} />
        <Camp eticheta="Finisaj" name="finisaj" defaultValue={v?.finisaj} />
        <Camp eticheta="Cod în Saga" name="codSaga" defaultValue={v?.codSaga} />
        {v ? <Bifa eticheta="Activă" name="activ" defaultChecked={v.activ} className="self-end pb-2" /> : <span />}
        <Camp eticheta="Cost" name="cost" inputMode="decimal" defaultValue={v?.costBani == null ? '' : scrieSutimi(v.costBani)} />
        <Alege eticheta="Moneda costului" name="costMoneda" defaultValue={v?.costMoneda}><option>RON</option><option>EUR</option></Alege>
        <Alege eticheta="Unde lipsește prețul" name="modPret" defaultValue={v?.modPret}><option value="fix">se scrie în ofertă</option><option value="adaos">cost plus adaos</option><option value="marja">cost plus marjă</option></Alege>
        <Camp eticheta="Adaos sau marjă, %" name="modBp" inputMode="decimal" defaultValue={v?.modBp ? scrieSutimi(v.modBp) : ''} />
      </div>
      <p className="mt-7 text-sm text-stins">Prețurile sunt fără TVA, pe {unitate.toLowerCase()}.</p>
      <div className="mt-3 grid gap-x-6 gap-y-5 sm:grid-cols-3">
        {niveluri.map((n) => {
          const p = v?.preturi.find((x) => x.nivelId === n.id)
          return <div key={n.id} className="grid grid-cols-[1fr_4.5rem] gap-3"><Camp eticheta={`Preț ${n.nume}`} name={`pret_${n.id}`} inputMode="decimal" defaultValue={p ? scrieSutimi(p.bani) : ''} /><Alege eticheta="Monedă" name={`moneda_${n.id}`} defaultValue={p?.moneda}><option>RON</option><option>EUR</option></Alege></div>
        })}
      </div>
    </Formular>
  )
}

export default async function Produs({ params }: { params: Promise<{ id: string }> }) {
  const u = await cerePagina('vanzari', 'stoc')
  const { id } = await params
  const editeaza = poate(u.rol, 'catalog')
  const [{ produs: p, variante, istoric }, niveluri, toate] = await Promise.all([sauNegasit(fisaProdus(u, id)), listaNiveluri(), editeaza ? listaProduse() : []])
  const ids = p.fel === 'material' ? variante.map((v) => v.id) : []
  const [liber, drum] = ids.length ? await Promise.all([stocLiber(undefined, ids), inDrum(ids)]) : [new Map<string, { mp: number; bucati: number }>(), new Map<string, { mp: number; sosireLa: string | null }[]>()]
  return (
    <>
      {p.imagine && <div role="img" aria-label={`Placă ${p.nume}`} className="-mx-[clamp(1rem,3.4vw,3rem)] -mt-10 mb-10 h-[min(44vh,26rem)] bg-cover bg-center" style={{ backgroundImage: `url(${p.imagine})` }} />}
      <h1>{p.nume}</h1><p className="mt-3 text-stins">{p.categorie}</p>
      <div className="mt-12 grid gap-x-16 gap-y-14 lg:grid-cols-[5fr_3fr]">
        <div className="grid min-w-0 content-start gap-14">
        {ids.length > 0 && (
          <section><h2>În stoc</h2>
            <ul className="mt-4 border-t">{variante.filter((v) => v.activ).map((v) => (
              <li key={v.id} className="border-b"><Link href={`/stoc?piatra=${v.id}`} className="flex flex-wrap justify-between gap-x-6 py-3.5 hover:bg-panou"><span>{numeVarianta('', v) || 'Varianta de bază'}</span><span>{liber.get(v.id)?.mp ? `${formatCant(liber.get(v.id)!.mp)} mp liberi` : <span className="text-stins">nimic liber</span>}{(drum.get(v.id) ?? []).map((d, i) => <span key={i} className="text-stins">, {formatCant(d.mp)} mp {d.sosireLa ? `sosesc ${formatZi(d.sosireLa)}` : 'pe drum'}</span>)}</span></Link></li>
            ))}</ul></section>
        )}
        <section>
          <h2>Variante și prețuri</h2>
          {editeaza ? (
            <div className="mt-4 border-t">
              {variante.map((v) => {
                const std = v.preturi.find((x) => x.nivelId === niveluri[0]!.id)
                return (
                  <details key={v.id} className="border-b" open={variante.length === 1}>
                    <summary className="flex justify-between gap-6 py-4 text-lg font-medium hover:bg-panou"><span>{numeVarianta('', v) || 'Varianta de bază'}{!v.activ && ', inactivă'}</span><span className="font-normal">{std ? formatBani(std.bani, std.moneda) : 'fără preț'}</span></summary>
                    <div className="pt-2 pb-8"><FormVarianta produsId={id} unitate={p.unitate} v={v} niveluri={niveluri} /></div>
                  </details>
                )
              })}
              <details className="border-b"><summary className="py-4"><span className="legatura">Adaugă o variantă</span></summary><div className="pt-2 pb-8"><FormVarianta produsId={id} unitate={p.unitate} niveluri={niveluri} /></div></details>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto"><table className="tabel"><thead><tr><th>Variantă</th>{niveluri.map((n) => <th key={n.id} className="dr">{n.nume}</th>)}</tr></thead>
              <tbody>{variante.filter((v) => v.activ).map((v) => <tr key={v.id}><td>{numeVarianta('', v) || 'Varianta de bază'}</td>{niveluri.map((n) => { const x = v.preturi.find((y) => y.nivelId === n.id); return <td key={n.id} className="dr">{x ? formatBani(x.bani, x.moneda) : 'fără preț'}</td> })}</tr>)}</tbody></table></div>
          )}
        </section>
        </div>
        {editeaza && (
          <div className="grid content-start gap-14">
            <section><h2 className="mb-5">Date</h2><FormProdus p={p} categorii={[...new Set(toate.map((x) => x.categorie))]} /></section>
            {istoric.length > 0 && <section><h2>Istoric</h2><ol className="mt-4 border-t">{istoric.map((i, n) => <li key={n} className="cifre border-b py-3">{i.mesaj}<span className="block text-sm text-stins">{i.cine}, {formatMoment(i.la)}</span></li>)}</ol></section>}
          </div>
        )}
      </div>
    </>
  )
}
