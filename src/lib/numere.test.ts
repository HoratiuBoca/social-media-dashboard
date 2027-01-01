import { describe, expect, it } from 'vitest'
import { convertesteBani, formatBani, formatCant, formatProcent, mmInCm, parseMm, parseSutimi, rotunjesteImpartire } from './numere'

describe('parseSutimi', () => {
  it.each([
    ['1.234,56', 123456], ['1234,5', 123450], ['1234.5', 123450], ['1.234', 123400], ['12.345.678', 1234567800],
    ['0,07', 7], [' 47,19 ', 4719], ['1 234,50', 123450], ['663', 66300],
  ])('citește %s', (text, asteptat) => expect(parseSutimi(text)).toBe(asteptat))
  it.each(['', '   ', 'abc', '12,345', '1,2,3', '12 lei', '-5', '1.23.4'])('refuză „%s”', (text) => expect(parseSutimi(text)).toBeNull())
})

describe('dimensiuni', () => {
  it('citește centimetri în milimetri', () => {
    expect(parseMm('120')).toBe(1200)
    expect(parseMm('33,5')).toBe(335)
    expect(parseMm('33,55')).toBeNull()
  })
  it('afișează înapoi fără zecimale inutile', () => {
    expect(mmInCm(1200)).toBe('120')
    expect(mmInCm(335)).toBe('33,5')
  })
})

describe('afișare', () => {
  it('folosește formatul românesc', () => {
    expect(formatBani(3128697, 'RON')).toBe('31.286,97 RON')
    expect(formatBani(-50, 'EUR')).toBe('-0,50 EUR')
    expect(formatCant(119)).toBe('1,19')
    expect(formatProcent(2100)).toBe('21%')
    expect(formatProcent(1250)).toBe('12,5%')
  })
})

describe('calcul exact', () => {
  it('rotunjește jumătatea în sus', () => {
    expect(rotunjesteImpartire(5, 1, 2)).toBe(3)
    expect(rotunjesteImpartire(1005, 1, 10)).toBe(101)
    expect(rotunjesteImpartire(-5, 1, 2)).toBe(-3)
  })
  it('convertește între lei și euro', () => {
    expect(convertesteBani(10000, 'EUR', 'RON', 50905)).toBe(50905)
    expect(convertesteBani(50905, 'RON', 'EUR', 50905)).toBe(10000)
    expect(convertesteBani(777, 'RON', 'RON', 50905)).toBe(777)
  })
})
