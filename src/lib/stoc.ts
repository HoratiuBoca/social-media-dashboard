import { convertesteBani, rotunjesteImpartire, type Moneda } from './numere'

export const FELURI_PLACA = ['placa', 'rest', 'dale'] as const
export type FelPlaca = (typeof FELURI_PLACA)[number]
export const NUME_FEL: Record<FelPlaca, string> = { placa: 'Placă', rest: 'Rest', dale: 'Dale' }
export const SERIE: Record<FelPlaca, string> = { placa: 'P', rest: 'R', dale: 'D' }

type Dim = { lungimeMm: number; latimeMm: number }

export const suprafataMm2 = (d: Dim & { bucati: number }) => d.lungimeMm * d.latimeMm * d.bucati
/** Sutimi de metru pătrat, ca toate cantitățile din aplicație. */
export const mpSutimi = (mm2: number) => rotunjesteImpartire(mm2, 1, 10_000)
export const valoareBani = (mm2: number, costMpBani: number) => rotunjesteImpartire(mm2, costMpBani, 1_000_000)

/** Piesa încape în placă, așezată drept sau întoarsă. */
export const incape = (in_: Dim, p: Dim) =>
  Math.max(in_.lungimeMm, in_.latimeMm) >= Math.max(p.lungimeMm, p.latimeMm) && Math.min(in_.lungimeMm, in_.latimeMm) >= Math.min(p.lungimeMm, p.latimeMm)

/** Întoarce problema tăierii, sau null când resturile pot ieși din placă. */
export function problemaTaiere(placa: Dim, resturi: (Dim & { bucati: number })[]): string | null {
  for (const [i, r] of resturi.entries()) {
    if (r.lungimeMm < 10 || r.latimeMm < 10 || r.bucati < 1) return `Restul ${i + 1}: scrie lungimea, lățimea și numărul de bucăți.`
    if (!incape(placa, r)) return `Restul ${i + 1} este mai mare decât placa.`
  }
  const total = resturi.reduce((a, r) => a + suprafataMm2(r), 0)
  return total > suprafataMm2({ ...placa, bucati: 1 }) ? 'Resturile au împreună mai mulți metri pătrați decât placa.' : null
}

/** Cost real pe mp, în lei: prețul furnizorului la curs, plus partea din transport. */
export const costMpReceptie = (r: { pretBani: number; moneda: Moneda; curs: number; transportBani: number; totalMm2: number }) =>
  convertesteBani(r.pretBani, r.moneda, 'RON', r.curs) + (r.totalMm2 ? rotunjesteImpartire(r.transportBani, 1_000_000, r.totalMm2) : 0)

/** Codul dintr-o etichetă scanată sau scris de mână: „https://…/s/P-0012”, „p12”, „R-0003”. */
export function codDinText(text: string): string | null {
  const t = text.trim()
  const m = /(?:^|\/s\/)([prd])[-\s]?0*(\d{1,7})$/i.exec(t)
  return m ? `${m[1]!.toUpperCase()}-${m[2]!.padStart(4, '0')}` : null
}
