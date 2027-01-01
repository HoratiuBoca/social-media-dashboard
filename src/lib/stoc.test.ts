import { describe, expect, it } from 'vitest'
import { codDinText, costMpReceptie, incape, mpSutimi, problemaTaiere, suprafataMm2, valoareBani } from './stoc'

const d = (lungimeMm: number, latimeMm: number, bucati = 1) => ({ lungimeMm, latimeMm, bucati })

describe('stoc', () => {
  it('suprafața și valoarea', () => {
    expect(mpSutimi(suprafataMm2(d(3200, 1950)))).toBe(624)
    expect(mpSutimi(suprafataMm2(d(600, 300, 120)))).toBe(2160)
    expect(valoareBani(suprafataMm2(d(3000, 2000)), 25050)).toBe(150300)
  })
  it('o piesă încape și întoarsă', () => {
    expect(incape(d(1200, 700), d(650, 1150))).toBe(true)
    expect(incape(d(1200, 700), d(750, 1000))).toBe(false)
  })
  it('resturile nu pot depăși placa', () => {
    expect(problemaTaiere(d(3000, 2000), [d(3000, 600), d(900, 800, 2)])).toBeNull()
    expect(problemaTaiere(d(3000, 2000), [d(3100, 100)])).toMatch(/mai mare decât placa/)
    expect(problemaTaiere(d(3000, 2000), [d(3000, 1200), d(3000, 900)])).toMatch(/împreună/)
    expect(problemaTaiere(d(3000, 2000), [d(0, 900)])).toMatch(/scrie lungimea/)
  })
  it('costul la recepție cuprinde cursul și transportul', () => {
    // 40,00 EUR × 5 = 200,00 lei; 1.200 lei transport la 60 mp = 20,00 lei/mp
    expect(costMpReceptie({ pretBani: 4000, moneda: 'EUR', curs: 50000, transportBani: 120000, totalMm2: 60_000_000 })).toBe(22000)
    expect(costMpReceptie({ pretBani: 4000, moneda: 'RON', curs: 50000, transportBani: 0, totalMm2: 0 })).toBe(4000)
  })
  it('recunoaște codul scanat sau scris, și doar pe al nostru', () => {
    expect(codDinText('https://erp.exemplu.ro/s/P-0012')).toBe('P-0012')
    expect(codDinText(' p12 ')).toBe('P-0012')
    expect(codDinText('r-10345')).toBe('R-10345')
    expect(codDinText('https://alt.exemplu.ro/produs/P-0012')).toBeNull()
    expect(codDinText('5941234567890')).toBeNull()
  })
})
