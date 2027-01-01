import { convertesteBani, rotunjesteImpartire, type Moneda } from '@/lib/numere'

export type ModPret = 'fix' | 'adaos' | 'marja'
export type SursaPret = 'special' | 'nivel' | 'implicit' | 'cost'

export type IntrarePret = {
  varianta: { costBani: number | null; costMoneda: Moneda; modPret: ModPret; modBp: number }
  preturi: { nivelId: string; bani: number; moneda: Moneda }[]
  special: { bani: number; moneda: Moneda; pana: string | null } | null
  nivelId: string
  nivelImplicitId: string
  azi: string
  moneda: Moneda
  curs: number
  preturiCuTva: boolean
  cotaTvaBp: number
}
export type PretRezolvat = { bani: number; sursa: SursaPret }

export const NUME_SURSA: Record<SursaPret, string> = {
  special: 'preț special al clientului',
  nivel: 'prețul nivelului',
  implicit: 'prețul nivelului implicit',
  cost: 'calculat din cost',
}

/** Primul preț care există câștigă: special, nivelul clientului, nivelul implicit, cost. */
export function rezolvaPret(i: IntrarePret): PretRezolvat | null {
  const gata = (bani: number, moneda: Moneda, sursa: SursaPret): PretRezolvat => {
    const net = convertesteBani(bani, moneda, i.moneda, i.curs)
    return { bani: i.preturiCuTva ? rotunjesteImpartire(net, 10_000 + i.cotaTvaBp, 10_000) : net, sursa }
  }
  if (i.special && (!i.special.pana || i.special.pana >= i.azi)) return gata(i.special.bani, i.special.moneda, 'special')
  for (const [nivel, sursa] of [[i.nivelId, 'nivel'], [i.nivelImplicitId, 'implicit']] as const) {
    const p = i.preturi.find((x) => x.nivelId === nivel)
    if (p) return gata(p.bani, p.moneda, sursa)
  }
  const { costBani, costMoneda, modPret, modBp } = i.varianta
  if (costBani === null || modPret === 'fix') return null
  if (modPret === 'adaos') return gata(rotunjesteImpartire(costBani, 10_000 + modBp, 10_000), costMoneda, 'cost')
  return modBp >= 10_000 ? null : gata(rotunjesteImpartire(costBani, 10_000, 10_000 - modBp), costMoneda, 'cost')
}
