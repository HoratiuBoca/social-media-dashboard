import { sql as q } from 'drizzle-orm'
import { contoare, jurnal, type Db, type utilizatori } from '@/db'
import { poate, type Drept } from '@/lib/drepturi'

export type Utilizator = Pick<typeof utilizatori.$inferSelect, 'id' | 'nume' | 'email' | 'telefon' | 'rol' | 'discountMaxBp'>

/** O problemă pe care o poate rezolva omul; mesajul ajunge pe ecran. */
export class Eroare extends Error {
  constructor(mesaj: string, readonly cod: 'invalid' | 'negasit' | 'interzis' = 'invalid') { super(mesaj) }
}
export const negasit = (ce: string) => new Eroare(ce, 'negasit')
export const cere = (u: Utilizator, drept: Drept) => {
  if (!poate(u.rol, drept)) throw new Eroare('Nu ai dreptul să faci această modificare.', 'interzis')
}
export const esteUuid = (v: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v)

export const noteaza = (d: Db, u: Utilizator | null, fel: 'oferta' | 'client' | 'produs' | 'cerere' | 'setari' | 'placa' | 'comanda' | 'furnizor' | 'inventar' | 'lucrare', obiectId: string, mesaj: string) =>
  d.insert(jurnal).values({ utilizatorId: u?.id ?? null, fel, obiectId, mesaj })

/** „Negru Crișana, 2 cm, lustruit” */
export const numeVarianta = (p: string, v: { grosimeMm: number | null; finisaj: string }) =>
  [p, v.grosimeMm ? `${String(v.grosimeMm / 10).replace('.', ',')} cm` : '', v.finisaj].filter(Boolean).join(', ')

export async function numarUrmator(d: Db, serie: string): Promise<number> {
  const [r] = await d.insert(contoare).values({ serie, ultimul: 1 })
    .onConflictDoUpdate({ target: contoare.serie, set: { ultimul: q`${contoare.ultimul} + 1` } }).returning()
  return r!.ultimul
}
