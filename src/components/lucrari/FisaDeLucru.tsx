import { formatCantUm, mmInCm } from '@/lib/numere'
import type { PachetLucru, PiesaLucru } from '@/lib/oferta/lucru'
import { LATURI } from '@/lib/oferta/tipuri'

const NUME = { fata: 'față', spate: 'spate', stanga: 'stânga', dreapta: 'dreapta' } as const
export const muchiiText = (p: PiesaLucru) => LATURI.filter((l) => p.muchii[l]).map((l) => NUME[l]).join(', ')
export const masuri = (p: PiesaLucru) => (p.lungimeMm ? `${mmInCm(p.lungimeMm)}${p.latimeMm ? ` × ${mmInCm(p.latimeMm)}` : ''}` : '')

/** Ce s-a comandat, fără prețuri: pentru atelier, montaj și procesul-verbal. */
export const FisaDeLucru = ({ fisa }: { fisa: PachetLucru[] }) => fisa.map((p) => (
  <section key={p.id} className="mt-6">
    <h3 className="text-lg font-medium">{p.denumire}{p.multiplicator > 1 && <span className="font-normal text-stins">, de {p.multiplicator} ori</span>}</h3>
    <ul className="mt-2 border-t">{p.linii.map((l) => (
      <li key={l.id} className="border-b py-3">
        <p className="flex items-baseline justify-between gap-6"><span>{l.descriere}</span><span className="cifre whitespace-nowrap text-stins">{formatCantUm(l.cant, l.unitate)}</span></p>
        {l.piese.length > 0 && <ul className="mt-1.5">{l.piese.map((x) => <li key={x.cheie} className="cifre grid grid-cols-[1fr_auto] gap-x-6 py-0.5 sm:grid-cols-[1fr_9rem_5rem_11rem]"><span>{x.denumire || 'Piesă'}</span><span className="text-right">{masuri(x)} cm</span><span className="text-stins sm:text-right">{x.bucati} buc</span><span className="text-right text-stins">{muchiiText(x)}</span></li>)}</ul>}
        {l.muchie && <p className="mt-1.5 text-[0.95rem] text-stins">{l.muchie}, {formatCantUm(l.mlMuchie, 'ML')}</p>}
      </li>
    ))}</ul>
  </section>
))
