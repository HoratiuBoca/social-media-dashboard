import { expect, it } from 'vitest'
import { facturaSagaXml, type FacturaSaga } from './xml'

const f: FacturaSaga = {
  furnizor: { nume: 'Atelier & Piatră SRL', cif: 'RO 12345678', regCom: 'J05/1/2000', capital: '', adresa: 'Str. Pietrei 1', banca: '', iban: '' },
  client: { nume: 'Casa <Verde> SRL', cif: '', regCom: '', judet: 'Bihor', adresa: 'Oradea', banca: '', iban: '' },
  numar: 'PROBA/15', data: '2027-01-10', scadenta: '2027-01-15', moneda: 'EUR', informatii: '',
  linii: [{ descriere: 'Blat "granit"', cod: 'GR-01', um: 'MP', cant: 119, pretBani: 40000, valoareBani: 47600, cotaTvaBp: 2100, tvaBani: 9996 }],
}

it('dă fișierului numele cerut de Saga', () => {
  expect(facturaSagaXml(f).numeFisier).toBe('F_12345678_PROBA-15_10-01-2027.xml')
})
it('scrie cifrele cu punct și datele zi.lună.an', () => {
  const { xml } = facturaSagaXml(f)
  expect(xml).toContain('<FacturaData>10.01.2027</FacturaData>')
  expect(xml).toContain('<Cantitate>1.19</Cantitate>')
  expect(xml).toContain('<Pret>400.00</Pret>')
  expect(xml).toContain('<Valoare>476.00</Valoare>')
  expect(xml).toContain('<CotaTVA>21</CotaTVA>')
  expect(xml).toContain('<TVA>99.96</TVA>')
  expect(xml).toContain('<FacturaMoneda>EUR</FacturaMoneda>')
})
it('protejează caracterele speciale', () => {
  const { xml } = facturaSagaXml(f)
  expect(xml).toContain('<FurnizorNume>Atelier &amp; Piatră SRL</FurnizorNume>')
  expect(xml).toContain('<ClientNume>Casa &lt;Verde&gt; SRL</ClientNume>')
  expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true)
})
it('nu trimite factură fără cod fiscal propriu', () => {
  expect(() => facturaSagaXml({ ...f, furnizor: { ...f.furnizor, cif: '' } })).toThrow(/codul fiscal al firmei/)
})
