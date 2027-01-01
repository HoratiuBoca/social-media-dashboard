import type { ReactNode } from 'react'
import { formatZi } from '@/lib/data'
import { formatCantUm, formatCurs, formatProcent, formatSuma, mmInCm } from '@/lib/numere'
import { calculeazaLinie, calculeazaOferta, seAduna, totalPachet } from '@/lib/oferta/calcul'
import type { DocumentOferta } from '@/lib/oferta/document'
import type { Linie, Pachet } from '@/lib/oferta/tipuri'

/** Piesele pe scurt: „Blat 240 × 62 cm, 2 buc.” */
export const pieseText = (l: Linie) => l.fel !== 'piese' ? [] : l.piese.filter((p) => p.lungimeMm || p.denumire).map((p) =>
  [p.denumire, p.lungimeMm ? `${mmInCm(p.lungimeMm)}${p.latimeMm ? ` × ${mmInCm(p.latimeMm)}` : ''} cm` : '', p.bucati !== 1 ? `${p.bucati} buc.` : ''].filter(Boolean).join(', '))

function Linii({ p, moneda }: { p: Pachet; moneda: string }) {
  const cap = 'pb-2 text-right text-sm font-normal text-stins'
  return (
    <table className="w-full border-collapse max-sm:block [&_tbody]:max-sm:block">
      <thead className="max-sm:hidden"><tr className="border-b border-linie-tare"><th className={`${cap} !text-left`}>Descriere</th><th className={`${cap} w-32`}>Cantitate</th>{!p.cumulat && <><th className={`${cap} w-32`}>Preț</th><th className={`${cap} w-36`}>Valoare, {moneda}</th></>}</tr></thead>
      <tbody>{p.linii.flatMap((l) => {
        const c = calculeazaLinie(l)
        const rand = (cheie: string, nume: string, sub: string[], cant: number, um: string, pret: number, valoare: number) => (
          <tr key={cheie} className="border-b align-baseline max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:gap-x-4 max-sm:py-3">
            <td className="py-3 pr-4 max-sm:col-span-2 max-sm:py-0">{nume}{sub.length > 0 && <span className="cifre mt-1 block text-[0.925rem] text-stins">{sub.map((s, i) => <span key={i} className="block">{s}</span>)}</span>}</td>
            <td className="cifre py-3 pl-4 text-right whitespace-nowrap max-sm:py-0 max-sm:pl-0 max-sm:text-left max-sm:text-stins">{formatCantUm(cant, um)}{!p.cumulat && <span className="sm:hidden"> × {formatSuma(pret)}</span>}</td>
            {!p.cumulat && <><td className="cifre py-3 pl-4 text-right max-sm:hidden">{formatSuma(pret)}{l.reducereBp > 0 && <span className="block text-sm text-stins">-{formatProcent(l.reducereBp)}</span>}</td><td className="cifre py-3 pl-4 text-right max-sm:py-0">{formatSuma(valoare)}</td></>}
          </tr>)
        return [
          rand(l.id, l.descriere, pieseText(l), c.cant, l.unitate, l.pretBani, c.valoareBani),
          ...(l.muchie && c.mlMuchii ? [rand(`${l.id}m`, l.muchie.descriere, [], c.mlMuchii, 'ML', l.muchie.pretBani, c.valoareMuchieBani)] : []),
        ]
      })}</tbody>
    </table>
  )
}

/** Oferta așa cum o citește clientul, pe pagina lui și în aplicație. */
export function VedereOferta({ d, onAlege, children }: { d: DocumentOferta; onAlege?: (grup: string, id: string) => void; children?: ReactNode }) {
  const t = calculeazaOferta(d.corp, d)
  const pietre = [...new Map(d.corp.pachete.flatMap((p) => p.linii).filter((l) => l.variantaId && d.poze[l.variantaId]).map((l) => [d.poze[l.variantaId!]!, l.descriere])).entries()]
  return (
    <div>
      {pietre.length > 0 && <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${Math.min(pietre.length, 3)}, minmax(0, 1fr))` }}>
        {pietre.slice(0, 3).map(([url, nume]) => <figure key={url}><div role="img" aria-label={nume} className="piatra h-[clamp(9rem,26vw,18rem)]" style={{ backgroundImage: `url(${url})` }} /><figcaption className="pt-2 text-[0.95rem] text-stins">{nume}</figcaption></figure>)}
      </div>}
      {d.corp.pachete.map((p) => {
        const total = totalPachet(p).valoareBani * p.multiplicator
        return (
          <section key={p.id} className="mt-12">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <h2>{p.denumire}{p.multiplicator > 1 && <span className="cifre font-normal text-stins"> × {p.multiplicator}</span>}</h2><span className="text-lg">{formatSuma(total)} {d.moneda}</span>
              {p.alegere && (onAlege
                ? <label className={`flex w-full items-center gap-3 border px-4 py-3 ${p.selectat ? 'border-rosu' : 'border-linie-tare'}`}><input type="radio" className="bifa" name={p.alegere} checked={p.selectat} onChange={() => onAlege(p.alegere, p.id)} />{p.selectat ? 'Ați ales această variantă' : 'Alegeți această variantă'}</label>
                : <span className="w-full text-stins">{p.selectat ? 'Varianta aleasă' : 'Variantă neinclusă în total'} la „{p.alegere}”</span>)}
            </div>
            <div className={seAduna(p) ? '' : 'opacity-60'}><Linii p={p} moneda={d.moneda} /></div>
            {p.multiplicator > 1 && <p className="cifre mt-3 text-right text-stins">{p.multiplicator} × {formatSuma(totalPachet(p).valoareBani)} {d.moneda}</p>}
          </section>
        )
      })}
      <div className="mt-12 grid gap-10 border-t border-linie-tare pt-6 md:grid-cols-[1fr_22rem]">
        <div className="max-w-prose text-[0.975rem] whitespace-pre-line text-stins">{d.note}{d.moneda === 'EUR' && `\nCurs de referință: 1 EUR = ${formatCurs(d.curs)} RON.`}{d.preturiCuTva && '\nPrețurile pe linii includ TVA.'}</div>
        <div><dl className="cifre grid grid-cols-[1fr_auto] gap-y-2 [&>dd]:text-right [&>dt]:text-stins">
          {t.discountBani > 0 && <><dt>Subtotal</dt><dd>{formatSuma(t.subtotalBani)}</dd><dt>Discount {formatProcent(d.discountBp)}</dt><dd>-{formatSuma(t.discountBani)}</dd></>}
          <dt>Total fără TVA</dt><dd>{formatSuma(t.faraTvaBani)}</dd><dt>TVA {formatProcent(d.cotaTvaBp)}</dt><dd>{formatSuma(t.tvaBani)}</dd></dl>
          <p className="mt-4 flex items-baseline justify-between border-t pt-4"><span>Total</span><strong className="text-[1.75rem] font-medium">{formatSuma(t.totalBani)} {d.moneda}</strong></p>
          <p className="mt-1 text-right text-sm text-stins">Valabilă până la {formatZi(d.valabilaPana)}</p>
        </div>
      </div>
      {children}
    </div>
  )
}
