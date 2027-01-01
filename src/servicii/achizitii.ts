import { and, asc, desc, eq, inArray, sql as q } from 'drizzle-orm'
import { z } from 'zod'
import { comenziFurnizor, comenziLinii, db, depozite, furnizori, jurnal, miscari, placi, produse, receptii, setari, utilizatori, variante, type Db } from '@/db'
import { azi } from '@/lib/data'
import { poate } from '@/lib/drepturi'
import { MONEDE, rotunjesteImpartire as impart } from '@/lib/numere'
import { costMpReceptie, FELURI_PLACA, mpSutimi, suprafataMm2, valoareBani } from '@/lib/stoc'
import { cere, Eroare, esteUuid, negasit, noteaza, numarUrmator, numeVarianta, type Utilizator } from './comun'
import { introduce } from './stoc'

const vedeCosturi = (u: Utilizator) => poate(u.rol, 'costuri')
const t = (max: number) => z.string().trim().max(max)

/* ---------- Furnizori ---------- */

export const DateFurnizor = z.object({
  nume: t(160).min(1, 'Scrie numele furnizorului.'), cif: t(30), tara: t(60), adresa: t(240), contact: t(120), telefon: t(40), email: t(160),
  moneda: z.enum(MONEDE), codSaga: t(20), note: t(2000), activ: z.boolean(),
})
export const listaFurnizori = (toti = false) => db.select().from(furnizori).where(toti ? undefined : eq(furnizori.activ, true)).orderBy(asc(furnizori.nume))

export async function salveazaFurnizor(u: Utilizator, id: string | null, intrare: z.input<typeof DateFurnizor>): Promise<string> {
  cere(u, 'achizitii')
  const r = DateFurnizor.safeParse(intrare)
  if (!r.success) throw new Eroare(r.error.issues[0]!.message)
  const [f] = id ? await db.update(furnizori).set(r.data).where(eq(furnizori.id, id)).returning({ id: furnizori.id }) : await db.insert(furnizori).values(r.data).returning({ id: furnizori.id })
  if (!f) throw negasit('Furnizorul nu există.')
  await noteaza(db, u, 'furnizor', f.id, id ? 'A modificat furnizorul.' : 'A adăugat furnizorul.')
  return f.id
}

export async function fisaFurnizor(u: Utilizator, id: string) {
  cere(u, 'stoc')
  const [f] = esteUuid(id) ? await db.select().from(furnizori).where(eq(furnizori.id, id)) : []
  if (!f) throw negasit('Furnizorul nu există.')
  const [comenzi, consignatie] = await Promise.all([
    listaComenzi(u, id),
    db.select({ cod: placi.cod, stare: placi.stare, lungimeMm: placi.lungimeMm, latimeMm: placi.latimeMm, bucati: placi.bucati, costMpBani: placi.costMpBani, produs: produse.nume, grosimeMm: variante.grosimeMm, finisaj: variante.finisaj })
      .from(placi).innerJoin(variante, eq(variante.id, placi.variantaId)).innerJoin(produse, eq(produse.id, variante.produsId))
      .where(and(eq(placi.furnizorId, id), eq(placi.consignatie, true), inArray(placi.stare, ['stoc', 'consumata', 'lipsa']))).orderBy(desc(placi.stare), asc(placi.cod)),
  ])
  return { furnizor: f, comenzi, consignatie: consignatie.map((p) => ({ ...p, nume: numeVarianta(p.produs, p), mp: mpSutimi(suprafataMm2(p)), costMpBani: vedeCosturi(u) ? p.costMpBani : null })) }
}

/* ---------- Comenzi ---------- */

const mm = z.number('Scrie dimensiunile fiecărei linii.').int().min(10, 'Scrie dimensiunile fiecărei linii.').max(10_000, 'Dimensiunea depășește 10 metri. Scrie centimetri.')
const LinieComanda = z.object({
  id: z.uuid().nullable(), variantaId: z.uuid('Alege piatra pe fiecare linie.'), fel: z.enum(FELURI_PLACA), lungimeMm: mm, latimeMm: mm,
  bucati: z.number('Scrie numărul de bucăți.').int().min(1, 'Scrie numărul de bucăți.').max(100_000), pretBani: z.number().int().min(0).max(100_000_000),
}).refine((l) => l.fel === 'dale' || l.bucati <= 200, { message: 'O linie poate avea cel mult 200 de plăci.' })
export const DateComanda = z.object({
  furnizorId: z.uuid('Alege furnizorul.'), depozitId: z.uuid('Alege depozitul.'), moneda: z.enum(MONEDE), curs: z.number('Scrie cursul.').int().min(10_000, 'Cursul trebuie să fie între 1 și 20.').max(200_000, 'Cursul trebuie să fie între 1 și 20.'),
  consignatie: z.boolean(), sosireLa: z.iso.date('Data sosirii nu este corectă.').nullable(), note: t(2000), linii: z.array(LinieComanda).max(100),
})
export type DateComanda = z.input<typeof DateComanda>
const valideaza = (v: DateComanda) => {
  const r = DateComanda.safeParse(v)
  if (!r.success) throw new Eroare(r.error.issues[0]!.message)
  return r.data
}
const LIPSA = 'Comanda nu există.'
async function gaseste(d: Db, id: string, blocheaza = false) {
  if (!esteUuid(id)) throw negasit(LIPSA)
  const s = d.select().from(comenziFurnizor).where(eq(comenziFurnizor.id, id))
  const [c] = await (blocheaza ? s.for('update') : s)
  if (!c) throw negasit(LIPSA)
  return c
}

export async function salveazaComanda(u: Utilizator, id: string | null, intrare: DateComanda): Promise<string> {
  cere(u, 'achizitii')
  const { linii, ...date } = valideaza(intrare)
  return db.transaction(async (tx) => {
    let comandaId = id
    if (id) {
      const c = await gaseste(tx, id, true)
      if (c.stare !== 'ciorna') throw new Eroare('Comanda a fost trimisă, deci nu se mai schimbă.')
      await tx.update(comenziFurnizor).set(date).where(eq(comenziFurnizor.id, id))
      await tx.delete(comenziLinii).where(eq(comenziLinii.comandaId, id))
    } else {
      const an = azi().slice(0, 4)
      const [c] = await tx.insert(comenziFurnizor).values({ ...date, creataDe: u.id, numar: `CF-${an}-${String(await numarUrmator(tx, `CF-${an}`)).padStart(3, '0')}` }).returning({ id: comenziFurnizor.id })
      comandaId = c!.id
      await noteaza(tx, u, 'comanda', c!.id, 'A creat comanda.')
    }
    if (linii.length) await tx.insert(comenziLinii).values(linii.map(({ id: _, ...l }, ordine) => ({ ...l, ordine, comandaId: comandaId! })))
    return comandaId!
  })
}

export async function trimiteComanda(u: Utilizator, id: string) {
  cere(u, 'achizitii')
  await db.transaction(async (tx) => {
    const c = await gaseste(tx, id, true)
    if (c.stare !== 'ciorna') throw new Eroare('Comanda a fost deja trimisă.')
    const [l] = await tx.select({ id: comenziLinii.id }).from(comenziLinii).where(eq(comenziLinii.comandaId, id)).limit(1)
    if (!l) throw new Eroare('Comanda nu are nicio linie.')
    await tx.update(comenziFurnizor).set({ stare: 'trimisa', trimisaLa: new Date() }).where(eq(comenziFurnizor.id, id))
    await noteaza(tx, u, 'comanda', id, 'A trimis comanda.')
  })
}
export async function schimbaSosirea(u: Utilizator, id: string, sosireLa: string | null) {
  cere(u, 'achizitii')
  if (sosireLa && !/^\d{4}-\d{2}-\d{2}$/.test(sosireLa)) throw new Eroare('Alege data sosirii.')
  const c = await gaseste(db, id)
  if (c.stare !== 'trimisa' && c.stare !== 'partiala') throw new Eroare('Comanda nu mai așteaptă marfă.')
  await db.update(comenziFurnizor).set({ sosireLa }).where(eq(comenziFurnizor.id, id))
  await noteaza(db, u, 'comanda', id, sosireLa ? `Sosire estimată: ${sosireLa.split('-').reverse().join('.')}.` : 'Data sosirii a fost ștearsă.')
}
/** O comandă nesosită se anulează; una sosită în parte se închide cu ce a venit. */
export async function incheieComanda(u: Utilizator, id: string) {
  cere(u, 'achizitii')
  await db.transaction(async (tx) => {
    const c = await gaseste(tx, id, true)
    if (c.stare === 'receptionata' || c.stare === 'anulata') throw new Eroare('Comanda este deja închisă.')
    const stare = c.stare === 'partiala' ? 'receptionata' as const : 'anulata' as const
    await tx.update(comenziFurnizor).set({ stare }).where(eq(comenziFurnizor.id, id))
    await noteaza(tx, u, 'comanda', id, stare === 'anulata' ? 'A anulat comanda.' : 'A închis comanda cu ce a sosit.')
  })
}

export async function listaComenzi(u: Utilizator, furnizorId?: string) {
  cere(u, 'stoc')
  const [c, l] = await Promise.all([
    db.select({ id: comenziFurnizor.id, numar: comenziFurnizor.numar, stare: comenziFurnizor.stare, moneda: comenziFurnizor.moneda, consignatie: comenziFurnizor.consignatie, sosireLa: comenziFurnizor.sosireLa, trimisaLa: comenziFurnizor.trimisaLa, creataLa: comenziFurnizor.creataLa, furnizor: furnizori.nume, depozit: depozite.nume })
      .from(comenziFurnizor).innerJoin(furnizori, eq(furnizori.id, comenziFurnizor.furnizorId)).innerJoin(depozite, eq(depozite.id, comenziFurnizor.depozitId))
      .where(furnizorId ? eq(comenziFurnizor.furnizorId, furnizorId) : undefined).orderBy(desc(comenziFurnizor.creataLa)).limit(500),
    db.select({ l: comenziLinii, produs: produse.nume }).from(comenziLinii).innerJoin(variante, eq(variante.id, comenziLinii.variantaId)).innerJoin(produse, eq(produse.id, variante.produsId)).orderBy(comenziLinii.ordine),
  ])
  const linii = Map.groupBy(l, (x) => x.l.comandaId)
  return c.map((x) => {
    const ale = linii.get(x.id) ?? []
    return {
      ...x, pietre: [...new Set(ale.map((y) => y.produs))].join(', '), mp: mpSutimi(ale.reduce((a, y) => a + suprafataMm2(y.l), 0)),
      bucati: ale.reduce((a, y) => a + y.l.bucati, 0), primite: ale.reduce((a, y) => a + y.l.primite, 0),
      valoareBani: vedeCosturi(u) ? ale.reduce((a, y) => a + valoareBani(suprafataMm2(y.l), y.l.pretBani), 0) : null,
    }
  })
}

export async function fisaComanda(u: Utilizator, id: string) {
  cere(u, 'stoc')
  const c = await gaseste(db, id)
  const [[f], [dep], linii, rec, intrate, istoric] = await Promise.all([
    db.select().from(furnizori).where(eq(furnizori.id, c.furnizorId)), db.select().from(depozite).where(eq(depozite.id, c.depozitId)),
    db.select({ l: comenziLinii, produs: produse.nume, imagine: produse.imagine, grosimeMm: variante.grosimeMm, finisaj: variante.finisaj }).from(comenziLinii)
      .innerJoin(variante, eq(variante.id, comenziLinii.variantaId)).innerJoin(produse, eq(produse.id, variante.produsId)).where(eq(comenziLinii.comandaId, id)).orderBy(comenziLinii.ordine),
    db.select({ r: receptii, cine: utilizatori.nume }).from(receptii).innerJoin(utilizatori, eq(utilizatori.id, receptii.utilizatorId)).where(eq(receptii.comandaId, id)).orderBy(desc(receptii.la)),
    // Resturile tăiate între timp nu fac parte din ce a sosit.
    db.select({ receptieId: placi.receptieId, cod: placi.cod }).from(placi).innerJoin(receptii, eq(receptii.id, placi.receptieId)).where(and(eq(receptii.comandaId, id), q`${placi.parinteId} is null`)).orderBy(asc(placi.cod)),
    db.select({ id: jurnal.id, mesaj: jurnal.mesaj, la: jurnal.la, cine: utilizatori.nume }).from(jurnal).leftJoin(utilizatori, eq(utilizatori.id, jurnal.utilizatorId)).where(and(eq(jurnal.fel, 'comanda'), eq(jurnal.obiectId, id))).orderBy(desc(jurnal.id)).limit(50),
  ])
  const costuri = vedeCosturi(u)
  return {
    ...c, curs: costuri ? c.curs : 0, furnizor: f!, depozit: dep!, istoric,
    linii: linii.map(({ l, ...v }) => ({ ...l, pretBani: costuri ? l.pretBani : 0, nume: numeVarianta(v.produs, v), imagine: v.imagine, mp: mpSutimi(suprafataMm2(l)), valoareBani: costuri ? valoareBani(suprafataMm2(l), l.pretBani) : null })),
    receptii: rec.map(({ r, cine }) => ({ ...r, curs: costuri ? r.curs : 0, transportBani: costuri ? r.transportBani : 0, cine, coduri: intrate.filter((p) => p.receptieId === r.id).map((p) => p.cod) })),
  }
}

/* ---------- Recepție ---------- */

export const DateReceptie = z.object({
  document: t(80), data: z.iso.date('Alege data recepției.'), depozitId: z.uuid('Alege depozitul.'),
  linii: z.array(z.object({ linieId: z.uuid(), bucati: z.number().int().min(0).max(100_000), lungimeMm: mm, latimeMm: mm, raft: t(40), lot: t(60) })).max(100),
})
export async function receptioneaza(u: Utilizator, id: string, intrare: z.input<typeof DateReceptie>): Promise<string[]> {
  cere(u, 'stoc')
  const r = DateReceptie.safeParse(intrare)
  if (!r.success) throw new Eroare(r.error.issues[0]!.message)
  const date = r.data
  const sosite = date.linii.filter((l) => l.bucati > 0)
  if (!sosite.length) throw new Eroare('Scrie câte bucăți au sosit, măcar la o linie.')
  if (date.data > azi()) throw new Eroare('Data recepției nu poate fi în viitor.')
  return db.transaction(async (tx) => {
    const c = await gaseste(tx, id, true)
    if (c.stare !== 'trimisa' && c.stare !== 'partiala') throw new Eroare(c.stare === 'ciorna' ? 'Trimite întâi comanda.' : 'Comanda este închisă.')
    const linii = new Map((await tx.select().from(comenziLinii).where(eq(comenziLinii.comandaId, id))).map((l) => [l.id, l]))
    const an = date.data.slice(0, 4)
    const [rec] = await tx.insert(receptii).values({ numar: `NR-${an}-${String(await numarUrmator(tx, `NR-${an}`)).padStart(3, '0')}`, comandaId: id, document: date.document, data: date.data, curs: c.curs, utilizatorId: u.id }).returning()
    const coduri: string[] = []
    for (const s of sosite) {
      const l = linii.get(s.linieId)
      if (!l) throw new Eroare('O linie nu mai există în comandă. Reîncarcă pagina.')
      if (s.bucati > l.bucati - l.primite) throw new Eroare(`Ai scris ${s.bucati} bucăți, dar mai erau de primit ${l.bucati - l.primite}. Ce e în plus adaugă direct în stoc.`)
      const noi = await introduce(tx, u, {
        variantaId: l.variantaId, fel: l.fel, lungimeMm: s.lungimeMm, latimeMm: s.latimeMm, depozitId: date.depozitId, raft: s.raft, lot: s.lot,
        costMpBani: costMpReceptie({ ...l, moneda: c.moneda, curs: c.curs, transportBani: 0, totalMm2: 0 }), consignatie: c.consignatie, furnizorId: c.furnizorId, receptieId: rec!.id, linieId: l.id,
      }, s.bucati)
      coduri.push(...noi.map((n) => n.cod))
      await tx.update(comenziLinii).set({ primite: l.primite + s.bucati }).where(eq(comenziLinii.id, l.id))
      linii.set(l.id, { ...l, primite: l.primite + s.bucati })
    }
    const gata = [...linii.values()].every((l) => l.primite >= l.bucati)
    await tx.update(comenziFurnizor).set({ stare: gata ? 'receptionata' : 'partiala' }).where(eq(comenziFurnizor.id, id))
    await noteaza(tx, u, 'comanda', id, `Recepția ${rec!.numar}: ${coduri.length === 1 ? coduri[0] : `${coduri.length} coduri noi`}.`)
    return coduri
  })
}

/** Transportul și cursul se află de obicei mai târziu; costul se reface la tot ce a venit atunci, inclusiv la resturi. */
export async function salveazaCosturi(u: Utilizator, receptieId: string, d: { curs: number; transportBani: number; inCatalog: boolean }) {
  cere(u, 'costuri')
  if (!Number.isInteger(d.curs) || d.curs < 10_000 || d.curs > 200_000) throw new Eroare('Cursul trebuie să fie între 1 și 20.')
  if (!Number.isInteger(d.transportBani) || d.transportBani < 0) throw new Eroare('Transportul nu este un număr corect.')
  await db.transaction(async (tx) => {
    const [r] = esteUuid(receptieId) ? await tx.select().from(receptii).where(eq(receptii.id, receptieId)).for('update') : []
    if (!r) throw negasit('Recepția nu există.')
    const c = await gaseste(tx, r.comandaId)
    // Suprafața sosită vine din registru, fiindcă între timp plăcile au putut fi tăiate sau corectate.
    const sosite = (await tx.select({ l: comenziLinii, mm2: q<string>`sum(${miscari.mm2})::text` }).from(miscari).innerJoin(placi, eq(placi.id, miscari.placaId)).innerJoin(comenziLinii, eq(comenziLinii.id, placi.linieId))
      .where(and(eq(placi.receptieId, r.id), eq(miscari.fel, 'intrare'))).groupBy(comenziLinii.id)).map((x) => ({ ...x.l, mm2: Number(x.mm2) }))
    const totalMm2 = sosite.reduce((a, x) => a + x.mm2, 0)
    const cuCost = sosite.map((l) => ({ ...l, costMpBani: costMpReceptie({ pretBani: l.pretBani, moneda: c.moneda, curs: d.curs, transportBani: d.transportBani, totalMm2 }) }))
    for (const l of cuCost) await tx.update(placi).set({ costMpBani: l.costMpBani }).where(and(eq(placi.receptieId, r.id), eq(placi.linieId, l.id)))
    if (d.inCatalog) {
      for (const [v, ale] of Map.groupBy(cuCost, (x) => x.variantaId)) {
        const costBani = impart(ale.reduce((a, x) => a + valoareBani(x.mm2, x.costMpBani), 0), 1_000_000, ale.reduce((a, x) => a + x.mm2, 0))
        const [p] = await tx.update(variante).set({ costBani, costMoneda: 'RON' }).where(eq(variante.id, v)).returning({ id: variante.produsId })
        await noteaza(tx, u, 'produs', p!.id, `Cost nou din recepția ${r.numar}.`)
      }
    }
    await tx.update(receptii).set({ curs: d.curs, transportBani: d.transportBani }).where(eq(receptii.id, r.id))
    await noteaza(tx, u, 'comanda', c.id, `A refăcut costul pentru recepția ${r.numar}.`)
  })
}

/** Comenzile care trebuie să sosească, cu cele întârziate primele. */
export const deSosit = async (u: Utilizator) => (await listaComenzi(u)).filter((c) => c.stare === 'trimisa' || c.stare === 'partiala').sort((a, b) => (a.sosireLa ?? '9999').localeCompare(b.sosireLa ?? '9999'))

export async function comandaNoua(u: Utilizator) {
  cere(u, 'achizitii')
  const [s] = await db.select({ curs: setari.curs }).from(setari)
  return { curs: s!.curs }
}
