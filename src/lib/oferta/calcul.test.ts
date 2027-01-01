import { describe, expect, it } from 'vitest'
import { calculeazaLinie, calculeazaOferta, reducereEfectivaBp } from './calcul'
import { CorpOferta, linieNoua, pachetNou, piesaNoua, type Linie } from './tipuri'

const linie = (p: Partial<Linie>): Linie => ({ ...linieNoua(), descriere: 'x', ...p })
const fara = { discountBp: 0, cotaTvaBp: 2100, preturiCuTva: false }

describe('linie', () => {
  it('înmulțește cantitatea cu prețul', () => {
    expect(calculeazaLinie(linie({ cant: 4719, pretBani: 66300 })).valoareBani).toBe(3128697)
  })
  it('scade reducerea liniei', () => {
    expect(calculeazaLinie(linie({ cant: 100, pretBani: 10000, reducereBp: 1550 })).valoareBani).toBe(8450)
  })
  it('scoate mp din lista de trepte', () => {
    const l = linie({ fel: 'piese', unitate: 'MP', piese: [{ ...piesaNoua(), lungimeMm: 1200, latimeMm: 330, bucati: 3 }] })
    expect(calculeazaLinie(l).cant).toBe(119)
  })
  it('adaugă pierderea înainte de rotunjire', () => {
    const l = linie({ fel: 'piese', unitate: 'MP', pierdereBp: 1000, piese: [{ ...piesaNoua(), lungimeMm: 1200, latimeMm: 330, bucati: 3 }] })
    expect(calculeazaLinie(l).cant).toBe(131)
  })
  it('socotește ml și bucăți după unitate', () => {
    const piese = [{ ...piesaNoua(), lungimeMm: 1500, latimeMm: 250, bucati: 4 }]
    expect(calculeazaLinie(linie({ fel: 'piese', unitate: 'ML', piese })).cant).toBe(600)
    expect(calculeazaLinie(linie({ fel: 'piese', unitate: 'BUC', piese })).cant).toBe(400)
  })
  it('adună muchiile finisate separat', () => {
    const l = linie({
      fel: 'piese', unitate: 'MP', pretBani: 40000,
      piese: [{ ...piesaNoua(), lungimeMm: 1200, latimeMm: 330, bucati: 10, muchii: { fata: true, spate: false, stanga: true, dreapta: true } }],
      muchie: { variantaId: null, descriere: 'Finisare muchii', pretBani: 2500, pretListaBani: 2500, costBani: 1000 },
    })
    const r = calculeazaLinie(l)
    expect(r.mlMuchii).toBe(1860)
    expect(r.valoareMuchieBani).toBe(46500)
    expect(r.valoareBani).toBe(396 * 400)
  })
})

describe('ofertă', () => {
  const simpla = (bani: number, cost: number | null = null) => linie({ cant: 100, pretBani: bani, pretListaBani: bani, costBani: cost })

  it('multiplică pachetele identice și adaugă TVA', () => {
    const t = calculeazaOferta({ pachete: [{ ...pachetNou('Baie'), multiplicator: 20, linii: [simpla(10000, 6000)] }] }, fara)
    expect(t).toMatchObject({ subtotalBani: 200000, tvaBani: 42000, totalBani: 242000, costBani: 120000, marjaBani: 80000, costLipsa: false })
  })
  it('numără o singură variantă dintr-o alegere', () => {
    const t = calculeazaOferta({ pachete: [
      { ...pachetNou('Blat granit'), alegere: 'Blat', selectat: false, linii: [simpla(50000)] },
      { ...pachetNou('Blat cuarț'), alegere: 'Blat', selectat: true, linii: [simpla(80000)] },
      { ...pachetNou('Montaj'), linii: [simpla(20000)] },
    ] }, fara)
    expect(t.subtotalBani).toBe(100000)
    expect(t.costLipsa).toBe(true)
  })
  it('scade discountul înainte de TVA', () => {
    const t = calculeazaOferta({ pachete: [{ ...pachetNou('A'), linii: [simpla(100000)] }] }, { ...fara, discountBp: 1000 })
    expect(t).toMatchObject({ discountBani: 10000, faraTvaBani: 90000, tvaBani: 18900, totalBani: 108900 })
  })
  it('extrage TVA când prețurile îl includ', () => {
    const t = calculeazaOferta({ pachete: [{ ...pachetNou('A'), linii: [simpla(121000)] }] }, { ...fara, preturiCuTva: true })
    expect(t).toMatchObject({ faraTvaBani: 100000, tvaBani: 21000, totalBani: 121000 })
  })
  it('dă zero pe o ofertă goală', () => {
    expect(calculeazaOferta({ pachete: [] }, fara)).toMatchObject({ totalBani: 0, marjaBp: null })
  })
  it('vede reducerea ascunsă în prețul schimbat de mână', () => {
    const corp = { pachete: [{ ...pachetNou('A'), linii: [linie({ cant: 100, pretBani: 9000, pretListaBani: 10000 })] }] }
    expect(reducereEfectivaBp(corp, 0)).toBe(1000)
    expect(reducereEfectivaBp(corp, 1000)).toBe(1900)
  })
})

describe('validare', () => {
  it('cere exact o variantă aleasă pe grup', () => {
    const corp = { pachete: [
      { ...pachetNou('a'), alegere: 'Blat', selectat: true }, { ...pachetNou('b'), alegere: 'Blat', selectat: true },
    ] }
    expect(CorpOferta.safeParse(corp).success).toBe(false)
  })
  it('refuză cantități și prețuri negative', () => {
    const corp = { pachete: [{ ...pachetNou('a'), linii: [linie({ cant: -1 })] }] }
    expect(CorpOferta.safeParse(corp).success).toBe(false)
  })
})
