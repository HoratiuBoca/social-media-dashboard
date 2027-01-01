import { describe, expect, it } from 'vitest'
import { diferente } from './diferente'
import { cheiPiese, fisaDeLucru, mpDeLucru } from './lucru'
import { linieNoua, pachetNou, piesaNoua, type CorpOferta, type Linie, type Pachet } from './tipuri'

const piesa = (lungimeMm: number, latimeMm: number, bucati: number) => ({ ...piesaNoua(), denumire: 'Blat', lungimeMm, latimeMm, bucati, muchii: { fata: true, spate: false, stanga: false, dreapta: false } })
const linie = (alte: Partial<Linie>): Linie => ({ ...linieNoua(), descriere: 'Linie', ...alte })
const pachet = (linii: Linie[], alte: Partial<Pachet> = {}): Pachet => ({ ...pachetNou('Blat'), linii, ...alte })
const blat = linie({ fel: 'piese', variantaId: 'granit', unitate: 'MP', descriere: 'Granit', pretBani: 10000, pierdereBp: 1000, piese: [piesa(2000, 600, 1)], muchie: { variantaId: null, descriere: 'Muchie dreaptă', pretBani: 3500, pretListaBani: null, costBani: 777 } })
const montaj = linie({ unitate: 'MP', variantaId: 'montaj', descriere: 'Montaj', cant: 120, pretBani: 5000 })

describe('fișa de lucru', () => {
  const corp: CorpOferta = { pachete: [pachet([blat, montaj], { multiplicator: 3 }), pachet([blat], { alegere: 'Blat', selectat: false })] }
  it('are piesele înmulțite, fără pierdere și fără niciun preț', () => {
    const f = fisaDeLucru(corp)
    expect(f).toHaveLength(1)
    expect(f[0]!.linii[0]).toMatchObject({ cant: 360, muchie: 'Muchie dreaptă', mlMuchie: 600, piese: [{ bucati: 3, lungimeMm: 2000 }] })
    expect(cheiPiese(f)).toHaveLength(1)
    expect(JSON.stringify(f)).not.toMatch(/bani|cost|pret/i)
  })
  it('suprafața numără piatra, nu și montajul', () => {
    expect(mpDeLucru(corp, new Set(['granit']))).toBe(360)
    expect(mpDeLucru({ pachete: [pachet([linie({ unitate: 'MP', variantaId: 'granit', cant: 4200 })])] }, new Set(['granit']))).toBe(4200)
    expect(mpDeLucru({ pachete: [] }, new Set())).toBe(0)
  })
})

describe('diferențele unui act adițional', () => {
  const inainte: CorpOferta = { pachete: [pachet([blat, montaj])] }
  const p = inainte.pachete[0]!
  it('nimic schimbat înseamnă listă goală', () => expect(diferente(inainte, structuredClone(inainte))).toEqual([]))
  it('adăugat, scos, schimbat, cu diferența de bani', () => {
    const maiLung = { ...blat, piese: [{ ...blat.piese[0]!, lungimeMm: 2500 }] }
    const nou = linie({ descriere: 'Decupaj', unitate: 'BUC', cant: 100, pretBani: 28000 })
    const d = diferente(inainte, { pachete: [{ ...p, linii: [maiLung, nou] }] })
    expect(d.map((x) => [x.fel, x.descriere, x.bani])).toEqual([
      ['schimbat', 'Granit', 3300 + 1750], ['adaugat', 'Decupaj', 28000], ['scos', 'Montaj', -6000],
    ])
    expect(d[0]!.inainte.join()).toContain('200 × 60 cm')
    expect(d[0]!.dupa.join()).toContain('250 × 60 cm')
  })
  it('schimbarea variantei alese se vede ca scos și adăugat, iar pachetul cumulat nu-și arată prețurile', () => {
    const a = pachet([blat], { alegere: 'M', selectat: true }), b = pachet([{ ...blat, id: 'x' }], { alegere: 'M', selectat: false, cumulat: true })
    const d = diferente({ pachete: [a, b] }, { pachete: [{ ...a, selectat: false }, { ...b, selectat: true }] })
    expect(d.map((x) => [x.fel, x.bani === null])).toEqual([['adaugat', true], ['scos', false]])
  })
})
