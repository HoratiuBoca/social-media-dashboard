import type { Moneda } from '@/lib/numere'
import type { CorpOferta } from './tipuri'

/** Tot ce apare pe oferta clientului. Se îngheață la trimitere. */
export type DocumentOferta = {
  firma: { nume: string; cif: string; regCom: string; adresa: string; telefon: string; email: string; banca: string; iban: string }
  client: { nume: string; cif: string; regCom: string; contact: string; telefon: string; email: string; adresa: string }
  agent: { nume: string; telefon: string; email: string }
  numar: string
  versiune: number
  titlu: string
  santier: string
  data: string
  valabilaPana: string
  moneda: Moneda
  curs: number
  cotaTvaBp: number
  preturiCuTva: boolean
  discountBp: number
  note: string
  corp: CorpOferta
  /** Poza plăcii pentru fiecare variantă de material din ofertă. */
  poze: Record<string, string>
  /** Doar la actele adiționale: comanda față de care se vede schimbarea. */
  act?: { nr: number; comanda: string; inainte: CorpOferta; discountInainteBp: number }
}

/** Scoate costurile și prețurile de listă, care nu au ce căuta la client sau la vânzător. */
export function faraCosturi(corp: CorpOferta, pastreazaLista = false): CorpOferta {
  const lista = (n: number | null) => (pastreazaLista ? n : null)
  return {
    pachete: corp.pachete.map((p) => ({
      ...p,
      linii: p.linii.map((l) => ({
        ...l, costBani: null, pretListaBani: lista(l.pretListaBani),
        muchie: l.muchie && { ...l.muchie, costBani: null, pretListaBani: lista(l.muchie.pretListaBani) },
      })),
    })),
  }
}
