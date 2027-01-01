import type { Moneda } from '@/lib/numere'

/**
 * Construiește factura în formatul XML pe care îl importă Saga.
 * Doar conținutul: cum ajunge fișierul în Saga (descărcare sau API) se hotărăște în altă parte.
 */
export type FacturaSaga = {
  furnizor: { nume: string; cif: string; regCom: string; capital: string; adresa: string; banca: string; iban: string }
  client: { nume: string; cif: string; regCom: string; judet: string; adresa: string; banca: string; iban: string }
  numar: string
  data: string
  scadenta: string
  moneda: Moneda
  informatii: string
  linii: {
    descriere: string; cod: string; um: string; cant: number
    pretBani: number; valoareBani: number; cotaTvaBp: number; tvaBani: number
  }[]
}

const SPECIALE: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' }
const curat = (v: string) =>
  // eslint-disable-next-line no-control-regex
  v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>]/g, (c) => SPECIALE[c]!)
const tag = (nume: string, v: string | number) => `<${nume}>${curat(String(v))}</${nume}>`
const sutimi = (n: number) => (n / 100).toFixed(2)
const zi = (iso: string, sep: string) => iso.split('-').reverse().join(sep)

export function facturaSagaXml(f: FacturaSaga): { numeFisier: string; xml: string } {
  const cif = f.furnizor.cif.replace(/\D/g, '')
  if (!cif) throw new Error('Completează codul fiscal al firmei în Setări înainte de a trimite spre Saga.')
  const linii = f.linii.map((l, i) =>
    ['<Linie>', tag('LinieNrCrt', i + 1), tag('Descriere', l.descriere), tag('CodArticolFurnizor', l.cod),
      tag('CodArticolClient', ''), tag('CodBare', ''), tag('InformatiiSuplimentare', ''), tag('UM', l.um),
      tag('Cantitate', sutimi(l.cant)), tag('Pret', sutimi(l.pretBani)), tag('Valoare', sutimi(l.valoareBani)),
      tag('CotaTVA', l.cotaTvaBp / 100), tag('TVA', sutimi(l.tvaBani)), '</Linie>'].join('\n'))
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>', '<Facturi>', '<Factura>', '<Antet>',
    tag('FurnizorNume', f.furnizor.nume), tag('FurnizorCIF', f.furnizor.cif.replace(/\s/g, '')),
    tag('FurnizorNrRegCom', f.furnizor.regCom), tag('FurnizorCapital', f.furnizor.capital),
    tag('FurnizorAdresa', f.furnizor.adresa), tag('FurnizorBanca', f.furnizor.banca), tag('FurnizorIBAN', f.furnizor.iban),
    tag('FurnizorInformatiiSuplimentare', ''),
    tag('ClientNume', f.client.nume), tag('ClientInformatiiSuplimentare', ''), tag('ClientCIF', f.client.cif.replace(/\s/g, '')),
    tag('ClientNrRegCom', f.client.regCom), tag('ClientJudet', f.client.judet), tag('ClientAdresa', f.client.adresa),
    tag('ClientBanca', f.client.banca), tag('ClientIBAN', f.client.iban),
    tag('FacturaNumar', f.numar), tag('FacturaData', zi(f.data, '.')), tag('FacturaScadenta', zi(f.scadenta, '.')),
    tag('FacturaTaxareInversa', 'Nu'), tag('FacturaTVAIncasare', 'Nu'),
    tag('FacturaInformatiiSuplimentare', f.informatii), tag('FacturaMoneda', f.moneda),
    '</Antet>', '<Detalii>', '<Continut>', ...linii, '</Continut>', '</Detalii>', '</Factura>', '</Facturi>', '',
  ].join('\n')
  const numar = f.numar.replace(/[^\p{L}\p{N}-]+/gu, '-')
  return { numeFisier: `F_${cif}_${numar}_${zi(f.data, '-')}.xml`, xml }
}
