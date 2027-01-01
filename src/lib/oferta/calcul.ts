import { rotunjesteImpartire as impart } from '@/lib/numere'
import type { CorpOferta, Linie, Pachet } from './tipuri'

export type OptiuniCalcul = { discountBp: number; cotaTvaBp: number; preturiCuTva: boolean }

export type LinieCalculata = {
  cant: number
  valoareBani: number
  costBani: number | null
  listaBani: number
  mlMuchii: number
  valoareMuchieBani: number
  costMuchieBani: number | null
  listaMuchieBani: number
}

/** Cantitatea netă din piese, în sutimi, înainte de pierdere. */
export function cantitateNeta(linie: Linie, pierdereBp = 0): number {
  if (linie.fel === 'simpla') return linie.cant
  const aduna = (f: (p: Linie['piese'][number]) => number) => linie.piese.reduce((s, p) => s + f(p) * p.bucati, 0)
  switch (linie.unitate) {
    case 'MP': return impart(aduna((p) => p.lungimeMm * p.latimeMm), 10_000 + pierdereBp, 10_000 * 10_000)
    case 'ML': return impart(aduna((p) => p.lungimeMm), 10_000 + pierdereBp, 10 * 10_000)
    default: return aduna(() => 100)
  }
}

export function mlMuchii(linie: Linie): number {
  const mm = linie.piese.reduce((s, p) => {
    const lungi = Number(p.muchii.fata) + Number(p.muchii.spate)
    const scurte = Number(p.muchii.stanga) + Number(p.muchii.dreapta)
    return s + (lungi * p.lungimeMm + scurte * p.latimeMm) * p.bucati
  }, 0)
  return impart(mm, 1, 10)
}

export function calculeazaLinie(linie: Linie): LinieCalculata {
  const cant = cantitateNeta(linie, linie.pierdereBp)
  const cuReducere = (bani: number) => impart(bani, 10_000 - linie.reducereBp, 10_000)
  const ml = linie.fel === 'piese' && linie.muchie ? mlMuchii(linie) : 0
  const m = linie.muchie
  return {
    cant,
    valoareBani: cuReducere(impart(cant, linie.pretBani, 100)),
    costBani: linie.costBani === null ? null : impart(cant, linie.costBani, 100),
    listaBani: impart(cant, linie.pretListaBani ?? linie.pretBani, 100),
    mlMuchii: ml,
    valoareMuchieBani: m ? cuReducere(impart(ml, m.pretBani, 100)) : 0,
    costMuchieBani: !m || ml === 0 ? 0 : m.costBani === null ? null : impart(ml, m.costBani, 100),
    listaMuchieBani: m ? impart(ml, m.pretListaBani ?? m.pretBani, 100) : 0,
  }
}

export type TotalPachet = { valoareBani: number; costBani: number; listaBani: number; costLipsa: boolean }

/** Totalul unui singur exemplar; multiplicatorul se aplică separat. */
export function totalPachet(pachet: Pachet): TotalPachet {
  const t: TotalPachet = { valoareBani: 0, costBani: 0, listaBani: 0, costLipsa: false }
  for (const linie of pachet.linii) {
    const l = calculeazaLinie(linie)
    t.valoareBani += l.valoareBani + l.valoareMuchieBani
    t.listaBani += l.listaBani + l.listaMuchieBani
    t.costBani += (l.costBani ?? 0) + (l.costMuchieBani ?? 0)
    if (l.costBani === null || l.costMuchieBani === null) t.costLipsa = true
  }
  return t
}

export const seAduna = (p: Pachet) => !p.alegere || p.selectat

export type TotaluriOferta = {
  subtotalBani: number
  discountBani: number
  faraTvaBani: number
  tvaBani: number
  totalBani: number
  costBani: number
  costLipsa: boolean
  marjaBani: number
  marjaBp: number | null
}

export function calculeazaOferta(corp: CorpOferta, o: OptiuniCalcul): TotaluriOferta {
  let subtotalBani = 0
  let costBani = 0
  let costLipsa = false
  for (const p of corp.pachete) {
    if (!seAduna(p)) continue
    const t = totalPachet(p)
    subtotalBani += t.valoareBani * p.multiplicator
    costBani += t.costBani * p.multiplicator
    costLipsa ||= t.costLipsa
  }
  const discountBani = impart(subtotalBani, o.discountBp, 10_000)
  const dupa = subtotalBani - discountBani
  const tvaBani = o.preturiCuTva ? impart(dupa, o.cotaTvaBp, 10_000 + o.cotaTvaBp) : impart(dupa, o.cotaTvaBp, 10_000)
  const faraTvaBani = o.preturiCuTva ? dupa - tvaBani : dupa
  const marjaBani = faraTvaBani - costBani
  return {
    subtotalBani, discountBani, faraTvaBani, tvaBani, totalBani: faraTvaBani + tvaBani,
    costBani, costLipsa, marjaBani,
    marjaBp: faraTvaBani > 0 ? impart(marjaBani, 10_000, faraTvaBani) : null,
  }
}

/** Cât s-a lăsat din prețul de listă, cu tot cu prețurile schimbate de mână. */
export function reducereEfectivaBp(corp: CorpOferta, discountBp: number): number {
  let lista = 0
  let real = 0
  for (const p of corp.pachete) {
    if (!seAduna(p)) continue
    const t = totalPachet(p)
    lista += t.listaBani * p.multiplicator
    real += t.valoareBani * p.multiplicator
  }
  if (lista <= 0) return 0
  return Math.max(0, 10_000 - impart(real, 10_000 - discountBp, lista))
}
