import { calculeazaLinie, mlMuchii, seAduna } from './calcul'
import type { CorpOferta, Linie, Piesa, Unitate } from './tipuri'

/** Ce vede atelierul și montajul: piese și cantități, niciodată prețuri. */
export type PiesaLucru = { cheie: string; denumire: string; lungimeMm: number; latimeMm: number; bucati: number; muchii: Piesa['muchii'] }
export type LinieLucru = { id: string; variantaId: string | null; descriere: string; unitate: Unitate; cant: number; piese: PiesaLucru[]; muchie: string; mlMuchie: number }
export type PachetLucru = { id: string; denumire: string; multiplicator: number; linii: LinieLucru[] }

export const fisaDeLucru = (corp: CorpOferta): PachetLucru[] => corp.pachete.filter(seAduna).map((p) => ({
  id: p.id, denumire: p.denumire, multiplicator: p.multiplicator,
  linii: p.linii.map((l) => ({
    id: l.id, variantaId: l.variantaId, descriere: l.descriere, unitate: l.unitate, cant: calculeazaLinie({ ...l, pierdereBp: 0 }).cant * p.multiplicator,
    piese: l.fel !== 'piese' ? [] : l.piese.filter((x) => x.bucati > 0 && (x.lungimeMm || x.denumire)).map((x) => ({
      cheie: `${l.id}/${x.id}`, denumire: x.denumire, lungimeMm: x.lungimeMm, latimeMm: x.latimeMm, bucati: x.bucati * p.multiplicator, muchii: x.muchii,
    })),
    muchie: l.muchie && mlMuchii(l) ? l.muchie.descriere : '', mlMuchie: l.muchie ? mlMuchii(l) * p.multiplicator : 0,
  })),
}))
export const cheiPiese = (f: PachetLucru[]) => f.flatMap((p) => p.linii.flatMap((l) => l.piese.map((x) => x.cheie)))

/** Suprafața care trece prin atelier, în sutimi de mp: piesele din piatră, fără pierdere, și placajele simple. */
export function mpDeLucru(corp: CorpOferta, materiale: ReadonlySet<string>): number {
  const mm2 = (l: Linie) => l.piese.reduce((a, p) => a + p.lungimeMm * p.latimeMm * p.bucati, 0)
  let sutimi = 0
  for (const p of corp.pachete.filter(seAduna)) for (const l of p.linii) {
    if (l.variantaId && !materiale.has(l.variantaId)) continue
    if (l.fel === 'piese') sutimi += Math.round((mm2(l) * p.multiplicator) / 10_000)
    else if (l.unitate === 'MP' && l.variantaId) sutimi += l.cant * p.multiplicator
  }
  return sutimi
}
