import { pieseText } from './piese'
import { calculeazaLinie, seAduna } from './calcul'
import { formatCantUm } from '@/lib/numere'
import type { CorpOferta, Linie, Pachet } from './tipuri'

export type Diferenta = {
  id: string; fel: 'adaugat' | 'scos' | 'schimbat'; descriere: string; pachet: string
  inainte: string[]; dupa: string[]
  /** Fără discountul general și fără TVA. Null când clientul vede doar totalul pachetului. */
  bani: number | null
}
type Rand = { l: Linie; p: Pachet; bani: number; text: string[] }

const valoare = (l: Linie, p: Pachet) => { const c = calculeazaLinie(l); return (c.valoareBani + c.valoareMuchieBani) * p.multiplicator }
function text(l: Linie, p: Pachet): string[] {
  const c = calculeazaLinie(l)
  return [`${formatCantUm(c.cant * p.multiplicator, l.unitate)}`, ...pieseText(l), ...(l.muchie && c.mlMuchii ? [`${l.muchie.descriere}, ${formatCantUm(c.mlMuchii * p.multiplicator, 'ML')}`] : [])]
}
const randuri = (corp: CorpOferta) => new Map<string, Rand>(corp.pachete.filter(seAduna).flatMap((p) => p.linii.map((l) => [l.id, { l, p, bani: valoare(l, p), text: text(l, p) }] as const)))

/** Ce se schimbă între comanda în vigoare și actul adițional, linie cu linie. */
export function diferente(inainte: CorpOferta, dupa: CorpOferta): Diferenta[] {
  const [a, b] = [randuri(inainte), randuri(dupa)]
  const r: Diferenta[] = []
  for (const [id, n] of b) {
    const v = a.get(id)
    const bani = n.p.cumulat || v?.p.cumulat ? null : n.bani - (v?.bani ?? 0)
    const comun = { id, pachet: n.p.denumire, descriere: n.l.descriere, dupa: n.text, bani }
    if (!v) r.push({ ...comun, fel: 'adaugat', inainte: [] })
    else if (v.bani !== n.bani || v.l.descriere !== n.l.descriere || v.text.join('\n') !== n.text.join('\n')) {
      r.push({ ...comun, fel: 'schimbat', inainte: v.l.descriere === n.l.descriere ? v.text : [v.l.descriere, ...v.text] })
    }
  }
  for (const [id, v] of a) if (!b.has(id)) r.push({ id, fel: 'scos', pachet: v.p.denumire, descriere: v.l.descriere, inainte: v.text, dupa: [], bani: v.p.cumulat ? null : -v.bani })
  return r
}
