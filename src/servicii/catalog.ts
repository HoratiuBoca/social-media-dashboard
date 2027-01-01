import { and, asc, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db, jurnal, niveluri, preturi, produse, utilizatori, variante } from '@/db'
import { poate } from '@/lib/drepturi'
import { formatBani, MONEDE } from '@/lib/numere'
import { UNITATI } from '@/lib/oferta/tipuri'
import { cere, Eroare, esteUuid, negasit, noteaza, type Utilizator } from './comun'
import { numeVarianta } from './oferte'

export async function listaProduse() {
  const [p, v, pr, [nivel]] = await Promise.all([
    db.select().from(produse).orderBy(asc(produse.fel), asc(produse.categorie), asc(produse.nume)),
    db.select({ id: variante.id, produsId: variante.produsId, grosimeMm: variante.grosimeMm, finisaj: variante.finisaj, activ: variante.activ }).from(variante).orderBy(variante.grosimeMm),
    db.select().from(preturi), db.select().from(niveluri).where(eq(niveluri.implicit, true)),
  ])
  const implicit = new Map(pr.filter((x) => x.nivelId === nivel?.id).map((x) => [x.variantaId, x]))
  const grupate = Map.groupBy(v.filter((x) => x.activ), (x) => x.produsId)
  return p.map((x) => {
    const ale = grupate.get(x.id) ?? []
    const preturiImplicite = ale.map((y) => implicit.get(y.id)).filter((y) => !!y).sort((a, b) => a.bani - b.bani)
    return { ...x, nrVariante: ale.length, deLa: preturiImplicite[0] ? { bani: preturiImplicite[0].bani, moneda: preturiImplicite[0].moneda } : null }
  })
}

export async function fisaProdus(u: Utilizator, id: string) {
  if (!esteUuid(id)) throw negasit('Produsul nu există.')
  const [produs] = await db.select().from(produse).where(eq(produse.id, id))
  if (!produs) throw negasit('Produsul nu există.')
  const [vs, ps, istoric] = await Promise.all([
    db.select().from(variante).where(eq(variante.produsId, id)).orderBy(asc(variante.grosimeMm), asc(variante.finisaj)),
    db.select({ variantaId: preturi.variantaId, nivelId: preturi.nivelId, bani: preturi.bani, moneda: preturi.moneda }).from(preturi)
      .innerJoin(variante, eq(variante.id, preturi.variantaId)).where(eq(variante.produsId, id)),
    db.select({ mesaj: jurnal.mesaj, la: jurnal.la, cine: utilizatori.nume }).from(jurnal).leftJoin(utilizatori, eq(utilizatori.id, jurnal.utilizatorId))
      .where(and(eq(jurnal.fel, 'produs'), eq(jurnal.obiectId, id))).orderBy(desc(jurnal.la)).limit(30),
  ])
  const costuri = poate(u.rol, 'costuri')
  return {
    produs, istoric: costuri ? istoric : [],
    variante: vs.map((v) => ({ ...v, costBani: costuri ? v.costBani : null, modBp: costuri ? v.modBp : 0, preturi: ps.filter((p) => p.variantaId === v.id) })),
  }
}

export const DateProdus = z.object({
  nume: z.string().trim().min(1, 'Scrie numele.').max(160),
  fel: z.enum(['material', 'serviciu', 'produs']),
  categorie: z.string().trim().min(1, 'Scrie categoria.').max(80),
  unitate: z.enum(UNITATI),
  activ: z.boolean().default(true),
})
export async function salveazaProdus(u: Utilizator, id: string | null, intrare: z.input<typeof DateProdus>): Promise<string> {
  cere(u, 'catalog')
  const r = DateProdus.safeParse(intrare)
  if (!r.success) throw new Eroare(r.error.issues[0]!.message)
  return db.transaction(async (tx) => {
    if (id) {
      await tx.update(produse).set(r.data).where(eq(produse.id, id))
      await noteaza(tx, u, 'produs', id, 'A modificat produsul.')
      return id
    }
    const [p] = await tx.insert(produse).values(r.data).returning({ id: produse.id })
    await tx.insert(variante).values({ produsId: p!.id })
    await noteaza(tx, u, 'produs', p!.id, 'A adăugat produsul.')
    return p!.id
  })
}

const suma = z.number().int().min(0).nullable()
export const DateVarianta = z.object({
  grosimeMm: z.number().int().min(1).max(2000).nullable(),
  finisaj: z.string().trim().max(80),
  codSaga: z.string().trim().max(20),
  costBani: suma,
  costMoneda: z.enum(MONEDE),
  modPret: z.enum(['fix', 'adaos', 'marja']),
  modBp: z.number().int().min(0).max(100_000),
  activ: z.boolean(),
  preturi: z.array(z.object({ nivelId: z.uuid(), bani: suma, moneda: z.enum(MONEDE) })),
}).refine((v) => v.modPret !== 'marja' || v.modBp < 10_000, { message: 'Marja trebuie să fie sub 100%.' })

export async function salveazaVarianta(u: Utilizator, produsId: string, id: string | null, intrare: z.input<typeof DateVarianta>) {
  cere(u, 'catalog')
  const r = DateVarianta.safeParse(intrare)
  if (!r.success) throw new Eroare(r.error.issues[0]!.message)
  const { preturi: lista, ...date } = r.data
  await db.transaction(async (tx) => {
    const [v] = id
      ? await tx.update(variante).set(date).where(and(eq(variante.id, id), eq(variante.produsId, produsId))).returning()
      : await tx.insert(variante).values({ ...date, produsId }).returning()
    if (!v) throw negasit('Varianta nu există.')
    const nivele = new Map((await tx.select().from(niveluri)).map((n) => [n.id, n.nume]))
    const vechi = new Map((await tx.select().from(preturi).where(eq(preturi.variantaId, v.id))).map((p) => [p.nivelId, p]))
    const nume = numeVarianta('', v) || 'varianta de bază'
    for (const p of lista) {
      const inainte = vechi.get(p.nivelId)
      if ((inainte?.bani ?? null) === p.bani && (p.bani === null || inainte?.moneda === p.moneda)) continue
      if (p.bani === null) await tx.delete(preturi).where(and(eq(preturi.variantaId, v.id), eq(preturi.nivelId, p.nivelId)))
      else await tx.insert(preturi).values({ variantaId: v.id, nivelId: p.nivelId, bani: p.bani, moneda: p.moneda })
        .onConflictDoUpdate({ target: [preturi.variantaId, preturi.nivelId], set: { bani: p.bani, moneda: p.moneda } })
      const scrie = (x: typeof inainte | typeof p | undefined) => (x?.bani != null ? formatBani(x.bani, x.moneda) : 'fără preț')
      await noteaza(tx, u, 'produs', produsId, `${nume}, nivel ${nivele.get(p.nivelId)}: ${scrie(inainte)} → ${scrie(p)}`)
    }
  })
}

export async function toateVariantele() {
  const r = await db.select({ id: variante.id, produs: produse.nume, grosimeMm: variante.grosimeMm, finisaj: variante.finisaj }).from(variante)
    .innerJoin(produse, eq(produse.id, variante.produsId)).where(and(eq(variante.activ, true), eq(produse.activ, true))).orderBy(asc(produse.nume), asc(variante.grosimeMm))
  return r.map((v) => ({ id: v.id, nume: numeVarianta(v.produs, v) }))
}
/** Doar pietrele, adică ce se ține în stoc pe plăci. */
export async function pietreCatalog() {
  const r = await db.select({ id: variante.id, produs: produse.nume, grosimeMm: variante.grosimeMm, finisaj: variante.finisaj }).from(variante)
    .innerJoin(produse, eq(produse.id, variante.produsId)).where(and(eq(variante.activ, true), eq(produse.activ, true), eq(produse.fel, 'material'))).orderBy(asc(produse.nume), asc(variante.grosimeMm))
  return r.map((v) => ({ id: v.id, nume: numeVarianta(v.produs, v) }))
}
