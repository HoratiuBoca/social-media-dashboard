import { and, asc, desc, eq, ilike, isNull, or } from 'drizzle-orm'
import { z } from 'zod'
import { clienti, db, jurnal, niveluri, oferte, preturiClient, produse, utilizatori, variante, type Db } from '@/db'
import { poate } from '@/lib/drepturi'
import { formatBani, type Moneda } from '@/lib/numere'
import { cere, Eroare, esteUuid, negasit, noteaza, type Utilizator } from './comun'

const t = (max: number) => z.string().trim().max(max).default('')
export const DateClient = z.object({
  fel: z.enum(['firma', 'persoana']),
  nume: z.string().trim().min(1, 'Scrie numele clientului.').max(160),
  cif: t(20), regCom: t(30), codSaga: t(20), contact: t(120), telefon: t(40), email: t(160),
  adresa: t(240), localitate: t(80), judet: t(60), nivelId: z.uuid().optional(), note: t(2000),
})
export type DateClient = z.input<typeof DateClient>

export const listaNiveluri = () => db.select().from(niveluri).orderBy(desc(niveluri.implicit), asc(niveluri.nume))

export function listaClienti(cauta = '') {
  const c = `%${cauta.trim().replace(/[%_\\]/g, '\\$&')}%`
  return db.select({ id: clienti.id, fel: clienti.fel, nume: clienti.nume, contact: clienti.contact, telefon: clienti.telefon, localitate: clienti.localitate, nivel: niveluri.nume })
    .from(clienti).innerJoin(niveluri, eq(niveluri.id, clienti.nivelId))
    .where(cauta.trim() ? or(ilike(clienti.nume, c), ilike(clienti.telefon, c), ilike(clienti.cif, c), ilike(clienti.contact, c)) : undefined)
    .orderBy(asc(clienti.nume)).limit(300)
}

export async function salveazaClient(u: Utilizator, id: string | null, intrare: DateClient, d: Db = db): Promise<string> {
  cere(u, 'vanzari')
  const r = DateClient.safeParse(intrare)
  if (!r.success) throw new Eroare(r.error.issues[0]!.message)
  const { nivelId, ...date } = r.data
  const nivele = await d.select().from(niveluri)
  const implicit = nivele.find((n) => n.implicit)!
  // Nivelul de preț schimbă ce plătește clientul, deci îl stabilește cine răspunde de prețuri.
  const nivel = poate(u.rol, 'catalog') ? nivele.find((n) => n.id === nivelId) : undefined
  if (!id) {
    const [c] = await d.insert(clienti).values({ ...date, nivelId: (nivel ?? implicit).id }).returning({ id: clienti.id })
    await noteaza(d, u, 'client', c!.id, 'A adăugat clientul.')
    return c!.id
  }
  const [c] = await d.update(clienti).set({ ...date, ...(nivel ? { nivelId: nivel.id } : {}) }).where(eq(clienti.id, id)).returning({ id: clienti.id })
  if (!c) throw negasit('Clientul nu există.')
  await noteaza(d, u, 'client', id, 'A modificat datele clientului.')
  return id
}

export async function fisaClient(u: Utilizator, id: string) {
  if (!esteUuid(id)) throw negasit('Clientul nu există.')
  const [client] = await db.select().from(clienti).where(eq(clienti.id, id))
  if (!client) throw negasit('Clientul nu există.')
  const [lista, speciale, istoric] = await Promise.all([
    db.select({ id: oferte.id, numar: oferte.numar, titlu: oferte.titlu, stare: oferte.stare, totalBani: oferte.totalBani, moneda: oferte.moneda, creataLa: oferte.creataLa })
      .from(oferte).where(and(eq(oferte.clientId, id), isNull(oferte.actPentru), poate(u.rol, 'toate_ofertele') ? undefined : eq(oferte.responsabilId, u.id))).orderBy(desc(oferte.creataLa)),
    db.select({ variantaId: preturiClient.variantaId, bani: preturiClient.bani, moneda: preturiClient.moneda, pana: preturiClient.pana, produs: produse.nume, grosimeMm: variante.grosimeMm, finisaj: variante.finisaj, unitate: produse.unitate })
      .from(preturiClient).innerJoin(variante, eq(variante.id, preturiClient.variantaId)).innerJoin(produse, eq(produse.id, variante.produsId)).where(eq(preturiClient.clientId, id)).orderBy(produse.nume),
    db.select({ mesaj: jurnal.mesaj, la: jurnal.la, cine: utilizatori.nume }).from(jurnal).leftJoin(utilizatori, eq(utilizatori.id, jurnal.utilizatorId))
      .where(and(eq(jurnal.fel, 'client'), eq(jurnal.obiectId, id))).orderBy(desc(jurnal.la)).limit(20),
  ])
  return { client, oferte: lista, speciale, istoric }
}

export async function punePretSpecial(u: Utilizator, clientId: string, variantaId: string, p: { bani: number; moneda: Moneda; pana: string | null } | null) {
  cere(u, 'catalog')
  if (!p) await db.delete(preturiClient).where(and(eq(preturiClient.clientId, clientId), eq(preturiClient.variantaId, variantaId)))
  else {
    await db.insert(preturiClient).values({ clientId, variantaId, ...p })
      .onConflictDoUpdate({ target: [preturiClient.clientId, preturiClient.variantaId], set: p })
  }
  await noteaza(db, u, 'client', clientId, p ? `A pus un preț special: ${formatBani(p.bani, p.moneda)}.` : 'A șters un preț special.')
}
