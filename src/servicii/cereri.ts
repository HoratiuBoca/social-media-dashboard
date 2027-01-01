import { and, asc, desc, eq, sql as q } from 'drizzle-orm'
import { z } from 'zod'
import { cereri, cereriNote, db, oferte, utilizatori } from '@/db'
import { poate } from '@/lib/drepturi'
import { salveazaClient } from './clienti'
import { Eroare, esteUuid, negasit, noteaza, type Utilizator } from './comun'
import { creeazaOferta } from './oferte'

const t = (max: number) => z.string().trim().max(max).default('')
export const DateCerere = z.object({
  nume: z.string().trim().min(1, 'Scrie numele celui care cere oferta.').max(160),
  telefon: t(40), email: t(160), sursa: t(60), lucrare: t(2000),
  valoareBani: z.number().int().min(0).nullable().default(null),
  revenireLa: z.iso.date().nullable().default(null),
  clientId: z.uuid().nullable().default(null),
})
export const SURSE = ['Telefon', 'Site', 'Recomandare', 'Showroom', 'Facebook', 'Instagram', 'Arhitect', 'Altă sursă']

const aleMele = (u: Utilizator) => (poate(u.rol, 'toate_ofertele') ? undefined : eq(cereri.responsabilId, u.id))

export const listaCereri = (u: Utilizator) =>
  db.select({
    id: cereri.id, nume: cereri.nume, telefon: cereri.telefon, lucrare: cereri.lucrare, sursa: cereri.sursa, stare: cereri.stare,
    valoareBani: cereri.valoareBani, revenireLa: cereri.revenireLa, creataLa: cereri.creataLa, responsabil: utilizatori.nume,
  }).from(cereri).innerJoin(utilizatori, eq(utilizatori.id, cereri.responsabilId)).where(aleMele(u))
    .orderBy(q`${cereri.revenireLa} asc nulls last`, desc(cereri.creataLa)).limit(500)

async function gaseste(u: Utilizator, id: string) {
  if (!esteUuid(id)) throw negasit('Cererea nu există.')
  const [c] = await db.select().from(cereri).where(and(eq(cereri.id, id), aleMele(u)))
  if (!c) throw negasit('Cererea nu există.')
  return c
}

export async function fisaCerere(u: Utilizator, id: string) {
  const cerere = await gaseste(u, id)
  const [note, legate, [responsabil]] = await Promise.all([
    db.select({ id: cereriNote.id, text: cereriNote.text, la: cereriNote.la, cine: utilizatori.nume }).from(cereriNote)
      .innerJoin(utilizatori, eq(utilizatori.id, cereriNote.utilizatorId)).where(eq(cereriNote.cerereId, id)).orderBy(desc(cereriNote.la)),
    db.select({ id: oferte.id, numar: oferte.numar, titlu: oferte.titlu, stare: oferte.stare }).from(oferte).where(eq(oferte.cerereId, id)).orderBy(asc(oferte.creataLa)),
    db.select({ nume: utilizatori.nume }).from(utilizatori).where(eq(utilizatori.id, cerere.responsabilId)),
  ])
  return { cerere, note, oferte: legate, responsabil: responsabil!.nume }
}

export async function salveazaCerere(u: Utilizator, id: string | null, intrare: z.input<typeof DateCerere>): Promise<string> {
  const r = DateCerere.safeParse(intrare)
  if (!r.success) throw new Eroare(r.error.issues[0]!.message)
  if (id) {
    await gaseste(u, id)
    await db.update(cereri).set(r.data).where(eq(cereri.id, id))
    return id
  }
  const [c] = await db.insert(cereri).values({ ...r.data, responsabilId: u.id }).returning({ id: cereri.id })
  return c!.id
}

export async function adaugaNota(u: Utilizator, id: string, text: string, revenireLa: string | null) {
  const c = await gaseste(u, id)
  if (!text.trim()) throw new Eroare('Scrie ce ați discutat.')
  await db.insert(cereriNote).values({ cerereId: id, utilizatorId: u.id, text: text.trim().slice(0, 4000) })
  await db.update(cereri).set({ revenireLa, ...(c.stare === 'noua' ? { stare: 'contactata' as const } : {}) }).where(eq(cereri.id, id))
}

export async function pierdeCererea(u: Utilizator, id: string, motiv: string) {
  await gaseste(u, id)
  if (!motiv.trim()) throw new Eroare('Scrie pe scurt de ce s-a pierdut.')
  await db.update(cereri).set({ stare: 'pierduta', motivPierdere: motiv.trim().slice(0, 500), revenireLa: null }).where(eq(cereri.id, id))
  await noteaza(db, u, 'cerere', id, `A închis cererea: ${motiv.trim()}`)
}

/** Face oferta și, dacă persoana nu e încă client, și fișa de client. */
export async function ofertaDinCerere(u: Utilizator, id: string): Promise<string> {
  const c = await gaseste(u, id)
  const clientId = c.clientId ?? (await salveazaClient(u, null, { fel: 'persoana', nume: c.nume, telefon: c.telefon, email: c.email }))
  if (!c.clientId) await db.update(cereri).set({ clientId }).where(eq(cereri.id, id))
  return creeazaOferta(u, { clientId, titlu: c.lucrare.split('\n')[0]!.slice(0, 120), cerereId: id })
}
