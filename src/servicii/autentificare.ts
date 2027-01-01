import { createHash, randomBytes } from 'node:crypto'
import { and, eq, gt, lt, sql } from 'drizzle-orm'
import { db, sesiuni, utilizatori } from '@/db'
import { ascundeParola, verificaParola } from '@/lib/parola'
import { Eroare, type Utilizator } from './comun'

export const ZILE_SESIUNE = 14
const INCERCARI = 5
const GRESIT = 'Email sau parolă greșită.'
const amprenta = (cheie: string) => createHash('sha256').update(cheie).digest('hex')
/** Ține timpul de răspuns egal și când emailul nu există. */
const PAROLA_FALSA = ascundeParola('nu-exista')

export async function autentifica(email: string, parola: string): Promise<string> {
  const [u] = await db.select().from(utilizatori).where(eq(utilizatori.email, email.trim().toLowerCase()))
  if (u?.blocatPana && u.blocatPana > new Date()) throw new Eroare('Prea multe încercări greșite. Încearcă din nou peste 15 minute.')
  const bun = await verificaParola(parola, u?.parola ?? (await PAROLA_FALSA))
  if (!u || !u.activ) throw new Eroare(GRESIT)
  if (!bun) {
    // Numărat în bază, ca încercările trimise deodată să nu scape de limită.
    const [r] = await db.update(utilizatori).set({ incercariGresite: sql`${utilizatori.incercariGresite} + 1` }).where(eq(utilizatori.id, u.id)).returning({ n: utilizatori.incercariGresite })
    if (r!.n >= INCERCARI) await db.update(utilizatori).set({ incercariGresite: 0, blocatPana: new Date(Date.now() + 15 * 60_000) }).where(eq(utilizatori.id, u.id))
    throw new Eroare(GRESIT)
  }
  await db.update(utilizatori).set({ incercariGresite: 0, blocatPana: null }).where(eq(utilizatori.id, u.id))
  await db.delete(sesiuni).where(lt(sesiuni.expiraLa, new Date()))
  const cheie = randomBytes(32).toString('base64url')
  await db.insert(sesiuni).values({ id: amprenta(cheie), utilizatorId: u.id, expiraLa: new Date(Date.now() + ZILE_SESIUNE * 86_400_000) })
  return cheie
}

export async function utilizatorDinCheie(cheie: string): Promise<Utilizator | null> {
  const [r] = await db.select({
    id: utilizatori.id, nume: utilizatori.nume, email: utilizatori.email, telefon: utilizatori.telefon, rol: utilizatori.rol, discountMaxBp: utilizatori.discountMaxBp,
  }).from(sesiuni).innerJoin(utilizatori, eq(utilizatori.id, sesiuni.utilizatorId))
    .where(and(eq(sesiuni.id, amprenta(cheie)), gt(sesiuni.expiraLa, new Date()), eq(utilizatori.activ, true)))
  return r ?? null
}
export const inchideSesiunea = (cheie: string) => db.delete(sesiuni).where(eq(sesiuni.id, amprenta(cheie)))
