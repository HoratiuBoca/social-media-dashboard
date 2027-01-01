import { describe, expect, it } from 'vitest'
import { rezolvaPret, type IntrarePret } from './pret'

const baza: IntrarePret = {
  varianta: { costBani: 20000, costMoneda: 'RON', modPret: 'fix', modBp: 0 },
  preturi: [{ nivelId: 'std', bani: 40000, moneda: 'RON' }, { nivelId: 'arh', bani: 36000, moneda: 'RON' }],
  special: null, nivelId: 'arh', nivelImplicitId: 'std', azi: '2027-01-10',
  moneda: 'RON', curs: 50000, preturiCuTva: false, cotaTvaBp: 2100,
}

describe('rezolvaPret', () => {
  it('ia prețul nivelului clientului', () => expect(rezolvaPret(baza)).toMatchObject({ bani: 36000, sursa: 'nivel' }))
  it('preferă prețul special valabil', () => {
    expect(rezolvaPret({ ...baza, special: { bani: 30000, moneda: 'RON', pana: '2027-01-10' } })).toMatchObject({ bani: 30000, sursa: 'special' })
  })
  it('ignoră prețul special expirat', () => {
    expect(rezolvaPret({ ...baza, special: { bani: 30000, moneda: 'RON', pana: '2027-01-09' } })).toMatchObject({ bani: 36000, sursa: 'nivel' })
  })
  it('cade pe nivelul implicit', () => expect(rezolvaPret({ ...baza, nivelId: 'nou' })).toMatchObject({ bani: 40000, sursa: 'implicit' }))
  it('deosebește adaosul de marjă', () => {
    const cost = { ...baza, preturi: [] }
    expect(rezolvaPret({ ...cost, varianta: { ...baza.varianta, modPret: 'adaos', modBp: 5000 } })).toMatchObject({ bani: 30000, sursa: 'cost' })
    expect(rezolvaPret({ ...cost, varianta: { ...baza.varianta, modPret: 'marja', modBp: 5000 } })).toMatchObject({ bani: 40000, sursa: 'cost' })
  })
  it('nu inventează un preț', () => expect(rezolvaPret({ ...baza, preturi: [] })).toBeNull())
  it('convertește și adaugă TVA', () => {
    expect(rezolvaPret({ ...baza, preturi: [{ nivelId: 'arh', bani: 10000, moneda: 'EUR' }], preturiCuTva: true })?.bani).toBe(60500)
  })
})
