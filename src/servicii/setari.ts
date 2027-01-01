import { asc, eq, ne, and } from 'drizzle-orm'
import { z } from 'zod'
import { db, niveluri, sesiuni, setari, utilizatori } from '@/db'
import { ROLURI } from '@/lib/drepturi'
import { ascundeParola } from '@/lib/parola'
import { cere, Eroare, noteaza, type Utilizator } from './comun'

export const citesteSetari = async () => (await db.select().from(setari))[0]!

const t = (max: number) => z.string().trim().max(max)
export const DateSetari = z.object({
  firma: t(160).min(1, 'Scrie numele firmei.'), cif: t(20), regCom: t(30), adresa: t(240), telefon: t(40), email: t(160), banca: t(80), iban: t(40),
  cotaTvaBp: z.number().int().min(0).max(5000), curs: z.number().int().min(10_000).max(200_000),
  valabilitateZile: z.number().int().min(1).max(365), note: t(4000), avansBp: z.number().int().min(0).max(10_000),
})
export async function salveazaSetari(u: Utilizator, intrare: z.input<typeof DateSetari>) {
  cere(u, 'setari')
  const r = DateSetari.safeParse(intrare)
  if (!r.success) throw new Eroare(r.error.issues[0]!.message)
  await db.update(setari).set(r.data).where(eq(setari.id, 1))
  await noteaza(db, u, 'setari', '1', 'A modificat setările firmei.')
}

export async function listaUtilizatori(u: Utilizator) {
  cere(u, 'setari')
  return db.select({ id: utilizatori.id, nume: utilizatori.nume, email: utilizatori.email, telefon: utilizatori.telefon, rol: utilizatori.rol, activ: utilizatori.activ, discountMaxBp: utilizatori.discountMaxBp, depozitId: utilizatori.depozitId })
    .from(utilizatori).orderBy(asc(utilizatori.nume))
}

export const DateUtilizator = z.object({
  nume: t(120).min(1, 'Scrie numele.'), email: z.email('Adresa de email nu este corectă.').transform((e) => e.toLowerCase()), telefon: t(40),
  rol: z.enum(ROLURI), activ: z.boolean(), discountMaxBp: z.number().int().min(0).max(10_000), depozitId: z.uuid().nullable().default(null), parola: z.string().max(200),
})
export async function salveazaUtilizator(u: Utilizator, id: string | null, intrare: z.input<typeof DateUtilizator>) {
  cere(u, 'setari')
  const r = DateUtilizator.safeParse(intrare)
  if (!r.success) throw new Eroare(r.error.issues[0]!.message)
  const { parola, ...date } = r.data
  if ((!id || parola) && parola.length < 10) throw new Eroare('Parola trebuie să aibă cel puțin 10 caractere.')
  if (id === u.id && (!date.activ || date.rol !== 'admin')) throw new Eroare('Nu îți poți scoate singur drepturile de administrator.')
  const [dublu] = await db.select({ id: utilizatori.id }).from(utilizatori).where(and(eq(utilizatori.email, date.email), id ? ne(utilizatori.id, id) : undefined))
  if (dublu) throw new Eroare('Există deja un utilizator cu acest email.')
  const valori = { ...date, ...(parola ? { parola: await ascundeParola(parola) } : {}) }
  if (!id) await db.insert(utilizatori).values(valori as typeof utilizatori.$inferInsert)
  else {
    await db.update(utilizatori).set(valori).where(eq(utilizatori.id, id))
    // O parolă nouă sau un cont oprit închide sesiunile deschise.
    if (parola || !date.activ) await db.delete(sesiuni).where(eq(sesiuni.utilizatorId, id))
  }
  await noteaza(db, u, 'setari', '1', `A salvat utilizatorul ${date.nume}.`)
}

export async function adaugaNivel(u: Utilizator, nume: string) {
  cere(u, 'setari')
  const n = nume.trim().slice(0, 60)
  if (!n) throw new Eroare('Scrie numele nivelului.')
  const [r] = await db.insert(niveluri).values({ nume: n }).onConflictDoNothing().returning()
  if (!r) throw new Eroare('Există deja un nivel cu acest nume.')
}
