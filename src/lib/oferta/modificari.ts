import { linieNoua, piesaNoua, type CorpOferta, type Linie, type Pachet } from './tipuri'

type Articol = { variantaId: string; nume: string; fel: string; unitate: Linie['unitate']; pretBani: number | null; costBani: number | null }

export const referintaDin = (a: Articol) => ({ variantaId: a.variantaId, descriere: a.nume, pretBani: a.pretBani ?? 0, pretListaBani: a.pretBani, costBani: a.costBani })

/** O linie nouă din catalog, sau aceeași linie cu alt material. */
export function linieDin(a: Articol, l?: Linie): Linie {
  if (l) return { ...l, ...referintaDin(a), unitate: a.unitate, fel: a.unitate === 'ORA' ? 'simpla' : l.fel }
  const nou = { ...linieNoua(), ...referintaDin(a), unitate: a.unitate }
  return a.fel === 'material' && (a.unitate === 'MP' || a.unitate === 'ML') ? { ...nou, fel: 'piese', piese: [piesaNoua()] } : nou
}

const uuid = () => globalThis.crypto.randomUUID()
export const copiazaLinie = (l: Linie): Linie => ({ ...l, id: uuid(), piese: l.piese.map((p) => ({ ...p, id: uuid() })) })
export const copiazaPachet = (p: Pachet): Pachet => ({ ...p, id: uuid(), linii: p.linii.map(copiazaLinie) })

/** Ține regula: exact o variantă aleasă în fiecare grup, iar pachetele fără grup se adună mereu. */
export function aseazaAlegeri(corp: CorpOferta, ales?: string): CorpOferta {
  const tinta = corp.pachete.find((p) => p.id === ales)
  const castigator = new Map<string, string>()
  if (tinta?.alegere) castigator.set(tinta.alegere, tinta.id)
  for (const p of corp.pachete) if (p.alegere && p.selectat && !castigator.has(p.alegere)) castigator.set(p.alegere, p.id)
  for (const p of corp.pachete) if (p.alegere && !castigator.has(p.alegere)) castigator.set(p.alegere, p.id)
  return { pachete: corp.pachete.map((p) => ({ ...p, selectat: !p.alegere || castigator.get(p.alegere) === p.id })) }
}

export function muta<T>(lista: T[], i: number, d: -1 | 1): T[] {
  const j = i + d
  if (j < 0 || j >= lista.length) return lista
  const r = [...lista]
  ;[r[i], r[j]] = [r[j]!, r[i]!]
  return r
}
