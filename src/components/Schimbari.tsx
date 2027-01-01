import { formatSuma } from '@/lib/numere'
import { calculeazaOferta } from '@/lib/oferta/calcul'
import { diferente } from '@/lib/oferta/diferente'
import type { DocumentOferta } from '@/lib/oferta/document'
import { Semn } from './Stare'

const FEL = { adaugat: ['verde', 'Se adaugă'], scos: ['taiat', 'Se scoate'], schimbat: ['jumatate', 'Se schimbă'] } as const
export const cuSemn = (bani: number) => `${bani > 0 ? '+' : ''}${formatSuma(bani)}`
/** Totalul comenzii înainte și după act. */
export function totaluriAct(d: Pick<DocumentOferta, 'corp' | 'discountBp' | 'cotaTvaBp' | 'preturiCuTva'> & { act: NonNullable<DocumentOferta['act']> }) {
  const inainte = calculeazaOferta(d.act.inainte, { ...d, discountBp: d.act.discountInainteBp }).totalBani, dupa = calculeazaOferta(d.corp, d).totalBani
  return { inainte, dupa, diferenta: dupa - inainte }
}

/** La o linie schimbată se arată doar ce diferă, ca omul să nu caute o piesă într-o listă lungă. */
export const doarCeDifera = (x: { fel: string; inainte: string[]; dupa: string[] }) => (x.fel !== 'schimbat' ? { inainte: x.inainte, dupa: x.dupa } : { inainte: x.inainte.filter((t) => !x.dupa.includes(t)), dupa: x.dupa.filter((t) => !x.inainte.includes(t)) })
/** Ce schimbă actul adițional față de comanda semnată. */
export function Schimbari({ d }: { d: DocumentOferta & { act: NonNullable<DocumentOferta['act']> } }) {
  const t = totaluriAct(d)
  return (
    <section className="mb-16">
      <h2>Ce se schimbă</h2>
      <ul className="mt-4 border-t border-linie-tare">
        {diferente(d.act.inainte, d.corp).map((y) => ({ ...y, ...doarCeDifera(y) })).map((x) => (
          <li key={x.id} className="grid grid-cols-[1fr_auto] gap-x-6 border-b py-3.5 sm:grid-cols-[8rem_1fr_auto]">
            <span className="text-[0.95rem] max-sm:col-span-2"><Semn fel={FEL[x.fel][0]}>{FEL[x.fel][1]}</Semn></span>
            <span><span className={x.fel === 'scos' ? 'text-stins line-through' : ''}>{x.descriere}</span>
              {x.fel === 'schimbat' && x.inainte.length > 0 && <span className="cifre mt-1 block text-[0.925rem] text-stins line-through">{x.inainte.join(', ')}</span>}
              <span className="cifre mt-0.5 block text-[0.925rem] text-stins">{(x.fel === 'scos' ? x.inainte : x.dupa).join(', ')}</span></span>
            <span className="cifre text-right">{x.bani === null ? '' : cuSemn(x.bani)}</span>
          </li>
        ))}
        {d.discountBp !== d.act.discountInainteBp && <li className="border-b py-3.5">Discountul general devine {String(d.discountBp / 100).replace('.', ',')}%, în loc de {String(d.act.discountInainteBp / 100).replace('.', ',')}%.</li>}
      </ul>
      <dl className="cifre mt-5 ml-auto grid max-w-md grid-cols-[1fr_auto] gap-y-2 [&>dd]:text-right [&>dt]:text-stins">
        <dt>Totalul comenzii până acum</dt><dd>{formatSuma(t.inainte)}</dd><dt>Diferența, cu TVA</dt><dd>{cuSemn(t.diferenta)}</dd>
      </dl>
      <p className="mt-3 ml-auto flex max-w-md items-baseline justify-between border-t pt-3"><span>Total după schimbare</span><strong className="text-[1.375rem] font-medium">{formatSuma(t.dupa)} {d.moneda}</strong></p>
    </section>
  )
}
