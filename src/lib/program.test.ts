import { describe, expect, it } from 'vitest'
import { calendar, durataPas, luniDin, mpPeZi, pasLucrator, paste, primaZiMontaj, programInapoi, sarbatoare, zileSarcina, type PasCuDurata } from './program'

const c = calendar()
const flux: PasCuDurata[] = [
  { fel: 'masurare', zile: 1, pauza: 2 }, { fel: 'atelier', zile: 1, pauza: 0 }, { fel: 'atelier', zile: 2, pauza: 1 }, { fel: 'montaj', zile: 1, pauza: 0 },
]

describe('zile lucrătoare', () => {
  it('Paștele ortodox, pe mai mulți ani', () => {
    expect([2024, 2025, 2026, 2027, 2028, 2030].map(paste)).toEqual(['2024-05-05', '2025-04-20', '2026-04-12', '2027-05-02', '2028-04-16', '2030-04-28'])
  })
  it('sărbătorile legale, fixe și mutabile', () => {
    expect(sarbatoare('2027-04-30')).toBe('Vinerea Mare')
    expect(sarbatoare('2027-05-03')).toBe('Paștele')
    expect(sarbatoare('2027-06-21')).toBe('Rusaliile')
    expect(sarbatoare('2027-12-01')).toBe('Ziua Națională')
    expect(sarbatoare('2027-03-08')).toBeNull()
  })
  it('sare peste weekend, sărbători și zile blocate', () => {
    expect(pasLucrator('2027-01-05', 1, c)).toBe('2027-01-08')
    expect(pasLucrator('2027-03-08', -1, c)).toBe('2027-03-05')
    expect(pasLucrator('2027-03-08', 2, calendar(['2027-03-09']))).toBe('2027-03-11')
    expect(pasLucrator('2027-03-06', 0, c)).toBe('2027-03-06')
  })
  it('luni din orice zi a săptămânii', () => {
    expect(['2027-03-08', '2027-03-10', '2027-03-14'].map(luniDin)).toEqual(['2027-03-08', '2027-03-08', '2027-03-08'])
  })
})

describe('programul unei lucrări', () => {
  it('pune pașii înapoi de la montaj, cu pauzele lor', () => {
    expect(programInapoi(flux, '2027-03-19', c)).toEqual([
      { dela: '2027-03-10', panaLa: '2027-03-10' }, { dela: '2027-03-15', panaLa: '2027-03-15' }, { dela: '2027-03-16', panaLa: '2027-03-17' }, { dela: '2027-03-19', panaLa: '2027-03-19' },
    ])
  })
  it('niciun pas nu cade într-o zi liberă și nu se suprapune cu următorul', () => {
    const cu = calendar(['2027-04-28'])
    const r = programInapoi(flux, '2027-05-07', cu)
    for (const [i, x] of r.entries()) { expect(cu(x.dela)).toBe(true); expect(cu(x.panaLa)).toBe(true); if (i) expect(x.dela > r[i - 1]!.panaLa).toBe(true) }
  })
  it('prima zi posibilă de montaj dă înapoi exact ziua de azi', () => {
    for (const azi of ['2027-03-08', '2027-01-05', '2027-04-29', '2027-03-06']) {
      const inceput = programInapoi(flux, primaZiMontaj(flux, azi, c), c)[0]!.dela
      expect(inceput).toBe(c(azi) ? azi : pasLucrator(azi, 1, c))
    }
  })
  it('ce vine după montaj merge înainte, iar fără montaj se pornește de la ultimul pas', () => {
    expect(programInapoi([...flux, { fel: 'alta', zile: 1, pauza: 0 }], '2027-03-19', c).at(-1)).toEqual({ dela: '2027-03-22', panaLa: '2027-03-22' })
    expect(programInapoi(flux.slice(1, 3), '2027-03-16', c)).toEqual([{ dela: '2027-03-15', panaLa: '2027-03-15' }, { dela: '2027-03-16', panaLa: '2027-03-17' }])
    expect(programInapoi([], '2027-03-16', c)).toEqual([])
  })
  it('montajul de sâmbătă rămâne sâmbăta', () => {
    const r = programInapoi(flux, '2027-03-20', c)
    expect(r[3]).toEqual({ dela: '2027-03-20', panaLa: '2027-03-20' })
    expect(r[2]!.panaLa).toBe('2027-03-18')
  })
  it('suprafața mare lungește pasul, iar cea zero nu', () => {
    expect(durataPas(1, 5000, 2000)).toBe(3)
    expect(durataPas(1, 4000, 2000)).toBe(2)
    expect(durataPas(2, 100, 2000)).toBe(2)
    expect(durataPas(1, 0, 2000)).toBe(1)
    expect(durataPas(1, 9000, null)).toBe(1)
  })
  it('zilele unei sarcini sar peste weekend, iar mp se împart între ele', () => {
    expect(zileSarcina({ dela: '2027-03-12', panaLa: '2027-03-15' }, c)).toEqual(['2027-03-12', '2027-03-15'])
    expect(zileSarcina({ dela: '2027-03-13', panaLa: '2027-03-13' }, c)).toEqual(['2027-03-13'])
    expect(mpPeZi(1001, 2)).toBe(501)
  })
})
