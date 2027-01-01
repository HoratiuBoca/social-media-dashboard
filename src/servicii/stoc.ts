import { alias } from 'drizzle-orm/pg-core'
import { and, asc, desc, eq, gte, inArray, isNull, ne, or, sql as q } from 'drizzle-orm'
import { z } from 'zod'
import {
  clienti, comenziFurnizor, comenziLinii, db, depozite, furnizori, jurnal, lucrari, miscari, oferte, placi, produse, receptii, rezervari, utilizatori, variante,
  type Db, type FelMiscare, type StarePlaca,
} from '@/db'
import { azi, formatZi } from '@/lib/data'
import { poate } from '@/lib/drepturi'
import { calculeazaLinie, seAduna } from '@/lib/oferta/calcul'
import type { CorpOferta } from '@/lib/oferta/tipuri'
import { FARA_LOC, locDinText } from '@/lib/traseu'
import { codDinText, FELURI_PLACA, incape, mpSutimi, problemaTaiere, SERIE, suprafataMm2, valoareBani, type FelPlaca } from '@/lib/stoc'
import { cere, Eroare, esteUuid, negasit, noteaza, numarUrmator, numeVarianta, type Utilizator } from './comun'

export type Placa = typeof placi.$inferSelect
const LIPSA = 'Codul nu există în stoc.'
const vedeCosturi = (u: Utilizator) => poate(u.rol, 'costuri')
const valideaza = <T extends z.ZodType>(schema: T, v: z.input<T>): z.output<T> => {
  const r = schema.safeParse(v)
  if (!r.success) throw new Eroare(r.error.issues[0]!.message)
  return r.data
}

/** O rezervare ține până la data ei; după acceptarea ofertei ține până la tăiere. */
const activa = () => and(isNull(rezervari.incheiataLa), or(gte(rezervari.panaLa, azi()), eq(oferte.stare, 'acceptata')))

/* ---------- Depozite ---------- */

export const listaDepozite = (toate = false) => db.select().from(depozite).where(toate ? undefined : eq(depozite.activ, true)).orderBy(asc(depozite.nume))

export async function salveazaDepozit(u: Utilizator, id: string | null, d: { nume: string; adresa: string; activ: boolean; harta?: string }) {
  cere(u, 'setari')
  const date = { ...valideaza(z.object({ nume: z.string().trim().min(1, 'Scrie numele depozitului.').max(80), adresa: z.string().trim().max(200), activ: z.boolean() }), d), loc: locDinText(d.harta ?? '') }
  if (d.harta?.trim() && !date.loc) throw new Eroare(FARA_LOC)
  const [dublu] = await db.select({ id: depozite.id }).from(depozite).where(and(eq(depozite.nume, date.nume), id ? ne(depozite.id, id) : undefined))
  if (dublu) throw new Eroare('Există deja un depozit cu acest nume.')
  if (id && !date.activ) {
    const [ocupat] = await db.select({ id: placi.id }).from(placi).where(and(eq(placi.depozitId, id), eq(placi.stare, 'stoc'))).limit(1)
    if (ocupat) throw new Eroare('Depozitul are marfă în el. Mut-o înainte de a-l închide.')
  }
  if (id) await db.update(depozite).set(date).where(eq(depozite.id, id))
  else await db.insert(depozite).values(date)
  await noteaza(db, u, 'setari', '1', `A salvat depozitul ${date.nume}.`)
}
async function depozitActiv(d: Db, id: string) {
  const [r] = esteUuid(id) ? await d.select().from(depozite).where(and(eq(depozite.id, id), eq(depozite.activ, true))) : []
  if (!r) throw new Eroare('Alege depozitul.')
  return r
}

/* ---------- Intrări ---------- */

type Mm = { bucati: number; mm2: number }
export const scrieMiscare = (d: Db, u: Utilizator | null, placaId: string, fel: FelMiscare, m: Mm, unde: { din?: string; in?: string; ofertaId?: string | null }) =>
  d.insert(miscari).values({ placaId, fel, ...m, dinDepozitId: unde.din ?? null, inDepozitId: unde.in ?? null, ofertaId: unde.ofertaId ?? null, utilizatorId: u?.id ?? null })
const toata = (p: { lungimeMm: number; latimeMm: number; bucati: number }): Mm => ({ bucati: p.bucati, mm2: suprafataMm2(p) })

export type IntrareStoc = Omit<typeof placi.$inferInsert, 'id' | 'cod' | 'bucati' | 'stare' | 'creataLa'>
/** Plăcile și resturile primesc fiecare codul lor; dalele identice rămân un singur palet cu număr de bucăți. */
export async function introduce(d: Db, u: Utilizator, p: IntrareStoc, bucati: number, fel: FelMiscare = 'intrare', ofertaId?: string | null): Promise<Placa[]> {
  const create: Placa[] = []
  for (let i = 0; i < (p.fel === 'dale' ? 1 : bucati); i++) {
    const cod = `${SERIE[p.fel]}-${String(await numarUrmator(d, SERIE[p.fel])).padStart(4, '0')}`
    const [n] = await d.insert(placi).values({ ...p, cod, bucati: p.fel === 'dale' ? bucati : 1 }).returning()
    await scrieMiscare(d, u, n!.id, fel, toata(n!), { in: n!.depozitId, ofertaId })
    create.push(n!)
  }
  return create
}

const mm = (ce: string) => z.number(`Scrie ${ce}.`).int().min(10, `Scrie ${ce}.`).max(10_000, 'Dimensiunea depășește 10 metri. Scrie centimetri.')
const text = (max: number) => z.string().trim().max(max)
export const DateIntrare = z.object({
  variantaId: z.uuid('Alege piatra.'), fel: z.enum(FELURI_PLACA), lungimeMm: mm('lungimea'), latimeMm: mm('lățimea'),
  bucati: z.number('Scrie câte bucăți sunt.').int().min(1, 'Scrie câte bucăți sunt.').max(100_000),
  depozitId: z.string(), raft: text(40), lot: text(60), defecte: text(500), costMpBani: z.number().int().min(0).nullable(),
  consignatie: z.boolean(), furnizorId: z.uuid().nullable(),
}).refine((v) => v.fel === 'dale' || v.bucati <= 200, { message: 'Poți adăuga cel mult 200 de plăci odată.' })

export async function adaugaInStoc(u: Utilizator, intrare: z.input<typeof DateIntrare>): Promise<string[]> {
  cere(u, 'stoc')
  const { bucati, ...p } = valideaza(DateIntrare, intrare)
  return db.transaction(async (tx) => {
    await depozitActiv(tx, p.depozitId)
    const [v] = await tx.select({ fel: produse.fel }).from(variante).innerJoin(produse, eq(produse.id, variante.produsId)).where(eq(variante.id, p.variantaId))
    if (v?.fel !== 'material') throw new Eroare('Alege o piatră din catalog.')
    return (await introduce(tx, u, { ...p, costMpBani: vedeCosturi(u) ? p.costMpBani : null }, bucati)).map((x) => x.cod)
  })
}

/* ---------- Citire ---------- */

export type RezervareActiva = { id: string; bucati: number; panaLa: string; ofertaId: string | null; numar: string | null; oferta: string | null; client: string; cine: string; utilizatorId: string; fixa: boolean }

async function rezervariActive(d: Db, ids?: string[]): Promise<Map<string, RezervareActiva[]>> {
  if (ids && !ids.length) return new Map()
  const clientOferta = alias(clienti, 'client_oferta')
  const r = await d.select({
    placaId: rezervari.placaId, id: rezervari.id, bucati: rezervari.bucati, panaLa: rezervari.panaLa, ofertaId: rezervari.ofertaId, numar: oferte.numar, oferta: oferte.titlu,
    client: q<string>`coalesce(${clienti.nume}, ${clientOferta.nume}, '')`, cine: utilizatori.nume, utilizatorId: rezervari.utilizatorId, stare: oferte.stare,
  }).from(rezervari).leftJoin(oferte, eq(oferte.id, rezervari.ofertaId)).leftJoin(clienti, eq(clienti.id, rezervari.clientId)).leftJoin(clientOferta, eq(clientOferta.id, oferte.clientId))
    .innerJoin(utilizatori, eq(utilizatori.id, rezervari.utilizatorId)).where(and(activa(), ids ? inArray(rezervari.placaId, ids) : undefined)).orderBy(asc(rezervari.panaLa))
  return Map.groupBy(r.map(({ stare, ...x }) => ({ ...x, fixa: stare === 'acceptata' })), (x) => x.placaId)
}
export const rezervate = (r: RezervareActiva[] | undefined) => (r ?? []).reduce((a, x) => a + x.bucati, 0)

const coloane = {
  id: placi.id, cod: placi.cod, fel: placi.fel, variantaId: placi.variantaId, lungimeMm: placi.lungimeMm, latimeMm: placi.latimeMm, bucati: placi.bucati, stare: placi.stare,
  depozitId: placi.depozitId, depozit: depozite.nume, raft: placi.raft, lot: placi.lot, defecte: placi.defecte, imaginePlaca: placi.imagine, costMpBani: placi.costMpBani, consignatie: placi.consignatie,
  produsId: produse.id, produs: produse.nume, categorie: produse.categorie, imagineProdus: produse.imagine, grosimeMm: variante.grosimeMm, finisaj: variante.finisaj,
}
export type RandStoc = Awaited<ReturnType<typeof listaStoc>>[number]
export type FiltreStoc = { depozit?: string; fel?: FelPlaca; lungimeMm?: number; latimeMm?: number; cauta?: string; doar?: 'libere' | 'rezervate'; variante?: string[]; coduri?: string[] }
const simplu = (t: string) => t.toLocaleLowerCase('ro').normalize('NFD').replace(/\p{M}/gu, '')

export async function listaStoc(u: Utilizator, f: FiltreStoc = {}) {
  const r = await db.select(coloane).from(placi).innerJoin(variante, eq(variante.id, placi.variantaId)).innerJoin(produse, eq(produse.id, variante.produsId)).innerJoin(depozite, eq(depozite.id, placi.depozitId))
    .where(and(eq(placi.stare, 'stoc'), f.depozit && esteUuid(f.depozit) ? eq(placi.depozitId, f.depozit) : undefined, f.fel ? eq(placi.fel, f.fel) : undefined,
      f.variante ? inArray(placi.variantaId, f.variante) : undefined, f.coduri ? inArray(placi.cod, f.coduri) : undefined))
    .orderBy(asc(produse.nume), asc(variante.grosimeMm), asc(variante.finisaj), desc(q`${placi.lungimeMm} * ${placi.latimeMm}`), asc(placi.cod))
  const rez = await rezervariActive(db)
  const cuvinte = simplu(f.cauta ?? '').split(/\s+/).filter(Boolean)
  const piesa = f.lungimeMm || f.latimeMm ? { lungimeMm: f.lungimeMm || f.latimeMm!, latimeMm: f.latimeMm || 1 } : null
  return r.map(({ imaginePlaca, imagineProdus, ...p }) => {
    const rezervarile = rez.get(p.id) ?? []
    return { ...p, nume: numeVarianta(p.produs, p), imagine: imaginePlaca || imagineProdus, costMpBani: vedeCosturi(u) ? p.costMpBani : null, rezervari: rezervarile, libere: Math.max(0, p.bucati - rezervate(rezervarile)) }
  }).filter((p) => (!piesa || incape(p, piesa)) && (!f.doar || (f.doar === 'libere' ? p.libere > 0 : p.rezervari.length > 0))
    && cuvinte.every((c) => simplu(`${p.cod} ${p.nume} ${p.categorie} ${p.raft} ${p.lot} ${p.depozit} ${p.rezervari.map((x) => x.client).join(' ')}`).includes(c)))
}

/** Suprafața liberă pe variantă, în sutimi de mp. */
export async function stocLiber(d: Db = db, ids?: string[]): Promise<Map<string, { mp: number; bucati: number }>> {
  if (ids && !ids.length) return new Map()
  const [p, rez] = await Promise.all([
    d.select({ id: placi.id, v: placi.variantaId, l: placi.lungimeMm, w: placi.latimeMm, b: placi.bucati }).from(placi).where(and(eq(placi.stare, 'stoc'), ids ? inArray(placi.variantaId, ids) : undefined)),
    rezervariActive(d),
  ])
  const t = new Map<string, { mm2: number; bucati: number }>()
  for (const x of p) {
    const libere = Math.max(0, x.b - rezervate(rez.get(x.id)))
    const a = t.get(x.v) ?? { mm2: 0, bucati: 0 }
    t.set(x.v, { mm2: a.mm2 + x.l * x.w * libere, bucati: a.bucati + libere })
  }
  return new Map([...t].map(([k, v]) => [k, { mp: mpSutimi(v.mm2), bucati: v.bucati }]))
}

/** Ce e comandat și încă nesosit, pe variantă. */
export async function inDrum(ids?: string[]) {
  const r = await db.select({ variantaId: comenziLinii.variantaId, l: comenziLinii.lungimeMm, w: comenziLinii.latimeMm, bucati: comenziLinii.bucati, primite: comenziLinii.primite, sosireLa: comenziFurnizor.sosireLa, comandaId: comenziFurnizor.id })
    .from(comenziLinii).innerJoin(comenziFurnizor, eq(comenziFurnizor.id, comenziLinii.comandaId))
    .where(and(inArray(comenziFurnizor.stare, ['trimisa', 'partiala']), ids ? inArray(comenziLinii.variantaId, ids.length ? ids : ['00000000-0000-0000-0000-000000000000']) : undefined)).orderBy(asc(comenziFurnizor.sosireLa))
  return Map.groupBy(r.filter((x) => x.bucati > x.primite).map((x) => ({ variantaId: x.variantaId, mp: mpSutimi(x.l * x.w * (x.bucati - x.primite)), sosireLa: x.sosireLa, comandaId: x.comandaId })), (x) => x.variantaId)
}

async function dupaCod(d: Db, cod: string, blocheaza = false): Promise<Placa> {
  const c = codDinText(cod)
  const s = c ? d.select().from(placi).where(eq(placi.cod, c)) : null
  const [p] = s ? await (blocheaza ? s.for('update') : s) : []
  if (!p) throw negasit(LIPSA)
  return p
}

export async function fisaPlaca(u: Utilizator, cod: string) {
  const p = await dupaCod(db, cod)
  const [[v], [dep], [f], [r], rez, [parinte], resturi, pasi, note] = await Promise.all([
    db.select({ v: variante, p: produse }).from(variante).innerJoin(produse, eq(produse.id, variante.produsId)).where(eq(variante.id, p.variantaId)),
    db.select().from(depozite).where(eq(depozite.id, p.depozitId)),
    p.furnizorId ? db.select({ id: furnizori.id, nume: furnizori.nume }).from(furnizori).where(eq(furnizori.id, p.furnizorId)) : [],
    p.receptieId ? db.select({ numar: receptii.numar, data: receptii.data, comandaId: receptii.comandaId, comanda: comenziFurnizor.numar }).from(receptii).innerJoin(comenziFurnizor, eq(comenziFurnizor.id, receptii.comandaId)).where(eq(receptii.id, p.receptieId)) : [],
    rezervariActive(db, [p.id]),
    p.parinteId ? db.select({ cod: placi.cod }).from(placi).where(eq(placi.id, p.parinteId)) : [],
    db.select({ cod: placi.cod, lungimeMm: placi.lungimeMm, latimeMm: placi.latimeMm, stare: placi.stare }).from(placi).where(eq(placi.parinteId, p.id)).orderBy(asc(placi.cod)),
    istoricMiscari(p.id),
    db.select({ id: jurnal.id, mesaj: jurnal.mesaj, la: jurnal.la, cine: utilizatori.nume }).from(jurnal).leftJoin(utilizatori, eq(utilizatori.id, jurnal.utilizatorId)).where(and(eq(jurnal.fel, 'placa'), eq(jurnal.obiectId, p.id))).orderBy(desc(jurnal.id)).limit(50),
  ])
  const rezervarile = rez.get(p.id) ?? []
  return {
    ...p, costMpBani: vedeCosturi(u) ? p.costMpBani : null, nume: numeVarianta(v!.p.nume, v!.v), produsId: v!.p.id, imagineProdus: v!.p.imagine, depozit: dep!.nume,
    furnizor: poate(u.rol, 'stoc') ? f ?? null : null, receptie: poate(u.rol, 'stoc') ? r ?? null : null, parinte: parinte?.cod ?? null, resturi, rezervari: rezervarile,
    libere: p.stare === 'stoc' ? Math.max(0, p.bucati - rezervate(rezervarile)) : 0,
    istoric: [...pasi, ...note.map((n) => ({ cheie: `n${n.id}`, text: n.mesaj, la: n.la, cine: n.cine }))].sort((a, b) => b.la.getTime() - a.la.getTime()),
  }
}

async function istoricMiscari(placaId: string) {
  const [din, in_] = [alias(depozite, 'din'), alias(depozite, 'in_')]
  const r = await db.select({ m: miscari, din: din.nume, in: in_.nume, cine: utilizatori.nume, oferta: oferte.titlu }).from(miscari).leftJoin(din, eq(din.id, miscari.dinDepozitId)).leftJoin(in_, eq(in_.id, miscari.inDepozitId))
    .leftJoin(utilizatori, eq(utilizatori.id, miscari.utilizatorId)).leftJoin(oferte, eq(oferte.id, miscari.ofertaId)).where(eq(miscari.placaId, placaId)).orderBy(desc(miscari.id)).limit(100)
  return r.flatMap(({ m, din: d, in: i, cine, oferta }) => {
    const buc = m.bucati > 1 ? `, ${m.bucati} bucăți` : ''
    const pentru = oferta ? ` pentru „${oferta}”` : ''
    const text = {
      intrare: `A intrat în stoc, ${i}${buc}.`, mutare: `Mutată din ${d} în ${i}.`, taiere: d ? `Tăiată${pentru}.` : `Rest din tăiere${pentru}, ${i}.`, consum: `Consumată${pentru}${buc}.`,
      rebut: `Scoasă ca rebut${buc}.`, retur: `Returnată la furnizor${buc}.`, lipsa: `Lipsă la inventar${buc}.`, corectie: i ? `Corectată: ${m.bucati > 1 ? `${m.bucati} bucăți` : 'în stoc'}, ${i}.` : '',
    }[m.fel]
    // Corecția se scrie ca ieșire veche plus intrare nouă; pe ecran apare o singură dată.
    return text ? [{ cheie: `m${m.id}`, text, la: m.la, cine }] : []
  })
}

/* ---------- Mutare, corecție ---------- */

const cereInStoc = (p: Placa) => { if (p.stare !== 'stoc') throw new Eroare(`${p.cod} nu mai este în stoc.`) }

export async function muta(u: Utilizator, cod: string, depozitId: string, raft: string) {
  cere(u, 'stoc')
  await db.transaction(async (tx) => {
    const p = await dupaCod(tx, cod, true)
    cereInStoc(p)
    const dep = await depozitActiv(tx, depozitId)
    await mutaIn(tx, u, p, dep.id, raft.trim().slice(0, 40))
  })
}
export async function mutaIn(d: Db, u: Utilizator, p: Placa, depozitId: string, raft: string) {
  if (p.depozitId === depozitId && p.raft === raft) return
  await d.update(placi).set({ depozitId, raft }).where(eq(placi.id, p.id))
  if (p.depozitId !== depozitId) await scrieMiscare(d, u, p.id, 'mutare', toata(p), { din: p.depozitId, in: depozitId })
  else await noteaza(d, u, 'placa', p.id, raft ? `Mutată la ${raft}.` : 'Locul din depozit a fost șters.')
}

export const DateCorectie = z.object({
  lungimeMm: mm('lungimea'), latimeMm: mm('lățimea'), bucati: z.number('Scrie câte bucăți sunt.').int().min(1, 'Dacă nu mai e nimic, scoate din stoc.').max(100_000),
  lot: text(60), defecte: text(500), costMpBani: z.number().int().min(0).nullable(),
})
export async function corecteaza(u: Utilizator, cod: string, intrare: z.input<typeof DateCorectie>, imagine?: string) {
  cere(u, 'stoc')
  const date = valideaza(DateCorectie, intrare)
  await db.transaction(async (tx) => {
    const p = await dupaCod(tx, cod, true)
    cereInStoc(p)
    const noua = { ...p, ...date, bucati: p.fel === 'dale' ? date.bucati : 1, costMpBani: vedeCosturi(u) ? date.costMpBani : p.costMpBani, imagine: imagine ?? p.imagine }
    await cereLoc(tx, p, noua.bucati)
    await tx.update(placi).set({ lungimeMm: noua.lungimeMm, latimeMm: noua.latimeMm, bucati: noua.bucati, lot: noua.lot, defecte: noua.defecte, costMpBani: noua.costMpBani, imagine: noua.imagine }).where(eq(placi.id, p.id))
    if (suprafataMm2(p) !== suprafataMm2(noua) || p.bucati !== noua.bucati) await corectie(tx, u, p, toata(p), toata(noua))
    if (p.defecte !== noua.defecte) await noteaza(tx, u, 'placa', p.id, noua.defecte ? `Defecte: ${noua.defecte}` : 'Defectele notate au fost șterse.')
    if (p.imagine !== noua.imagine) await noteaza(tx, u, 'placa', p.id, 'Poză nouă.')
  })
}
async function corectie(d: Db, u: Utilizator, p: Placa, inainte: Mm, dupa: Mm) {
  await scrieMiscare(d, u, p.id, 'corectie', inainte, { din: p.depozitId })
  await scrieMiscare(d, u, p.id, 'corectie', dupa, { in: p.depozitId })
}
/** Ce rămâne trebuie să acopere ce e deja pus deoparte. */
async function cereLoc(d: Db, p: Placa, raman: number) {
  const r = rezervate((await rezervariActive(d, [p.id])).get(p.id))
  if (p.fel === 'dale' && r > raman) throw new Eroare(`Din ${p.cod} sunt rezervate ${r} bucăți. Eliberează întâi rezervarea.`)
}
/** Numărătoarea de la inventar corectează paletul, chiar dacă o parte e rezervată. */
export async function corecteazaBucati(d: Db, u: Utilizator, p: Placa, bucati: number) {
  await d.update(placi).set({ bucati }).where(eq(placi.id, p.id))
  await corectie(d, u, p, toata(p), toata({ ...p, bucati }))
}

/* ---------- Rezervări ---------- */

export async function rezerva(u: Utilizator, cod: string, r: { ofertaId?: string | null; clientId?: string | null; panaLa: string; bucati?: number }) {
  if (!r.ofertaId && !r.clientId) throw new Eroare('Alege oferta sau clientul.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.panaLa) || r.panaLa < azi()) throw new Eroare('Alege o dată de expirare, de azi înainte.')
  await db.transaction(async (tx) => {
    const p = await dupaCod(tx, cod, true)
    cereInStoc(p)
    let pentru = ''
    if (r.ofertaId) {
      const [o] = esteUuid(r.ofertaId) ? await tx.select().from(oferte).where(eq(oferte.id, r.ofertaId)) : []
      if (!o || (o.responsabilId !== u.id && !poate(u.rol, 'toate_ofertele'))) throw new Eroare('Oferta nu există sau nu ai acces la ea.')
      if (o.stare === 'refuzata') throw new Eroare('Oferta a fost refuzată.')
      if (o.actPentru) throw new Eroare('Piatra se rezervă pe lucrare, nu pe actul adițional.')
      await cereDeschisa(tx, o.id)
      pentru = o.titlu
    } else {
      const [c] = esteUuid(r.clientId!) ? await tx.select().from(clienti).where(eq(clienti.id, r.clientId!)) : []
      if (!c) throw new Eroare('Alege clientul.')
      pentru = c.nume
    }
    const ale = (await rezervariActive(tx, [p.id])).get(p.id) ?? []
    const bucati = p.fel === 'dale' ? r.bucati ?? 0 : 1
    if (!Number.isInteger(bucati) || bucati < 1) throw new Eroare('Scrie câte bucăți rezervi.')
    const libere = p.bucati - rezervate(ale)
    if (bucati > libere) throw new Eroare(p.fel === 'dale' ? `Mai sunt libere ${Math.max(0, libere)} bucăți din ${p.cod}.` : `${p.cod} este deja rezervată pentru ${ale[0]!.client || ale[0]!.oferta}, până la ${formatZi(ale[0]!.panaLa)}.`)
    await tx.insert(rezervari).values({ placaId: p.id, bucati, ofertaId: r.ofertaId || null, clientId: r.ofertaId ? null : r.clientId, panaLa: r.panaLa, utilizatorId: u.id })
    await noteaza(tx, u, 'placa', p.id, `Rezervată pentru „${pentru}” până la ${formatZi(r.panaLa)}${p.fel === 'dale' ? `, ${bucati} bucăți` : ''}.`)
    if (r.ofertaId) await noteaza(tx, u, 'oferta', r.ofertaId, `A rezervat ${p.cod} până la ${formatZi(r.panaLa)}.`)
  })
}

export async function elibereaza(u: Utilizator, rezervareId: string) {
  if (!esteUuid(rezervareId)) throw negasit('Rezervarea nu există.')
  await db.transaction(async (tx) => {
    const [r] = await tx.select().from(rezervari).where(eq(rezervari.id, rezervareId)).for('update')
    if (!r) throw negasit('Rezervarea nu există.')
    if (r.utilizatorId !== u.id && !poate(u.rol, 'toate_ofertele')) throw new Eroare('Rezervarea este a altui coleg.', 'interzis')
    await incheie(tx, u, [r])
  })
}
async function incheie(d: Db, u: Utilizator | null, lista: (typeof rezervari.$inferSelect)[]) {
  for (const r of lista.filter((x) => !x.incheiataLa)) {
    await d.update(rezervari).set({ incheiataLa: new Date() }).where(eq(rezervari.id, r.id))
    await noteaza(d, u, 'placa', r.placaId, 'Rezervarea a fost eliberată.')
  }
}

/** După decizia clientului: la refuz se eliberează tot, la acceptare doar piatra din variantele nealese. */
export async function rezervariDupaDecizie(d: Db, u: Utilizator | null, ofertaId: string, corp: CorpOferta | null, inainte?: CorpOferta) {
  const r = await d.select({ r: rezervari, v: placi.variantaId }).from(rezervari).innerJoin(placi, eq(placi.id, rezervari.placaId)).where(and(eq(rezervari.ofertaId, ofertaId), isNull(rezervari.incheiataLa)))
  const toate = new Set([...(corp?.pachete ?? []), ...(inainte?.pachete ?? [])].flatMap((p) => p.linii.map((l) => l.variantaId)))
  const alese = new Set(corp?.pachete.filter(seAduna).flatMap((p) => p.linii.map((l) => l.variantaId)) ?? [])
  await incheie(d, u, r.filter((x) => !corp || (toate.has(x.v) && !alese.has(x.v))).map((x) => x.r))
}

/** Rezervarea altei lucrări oprește tăierea sau ieșirea; rezervarea lucrării de față se încheie. */
async function elibereazaPentru(d: Db, u: Utilizator, p: Placa, ofertaId: string | null, bucati: number) {
  const ale = (await rezervariActive(d, [p.id])).get(p.id) ?? []
  const altele = ale.filter((r) => !ofertaId || r.ofertaId !== ofertaId)
  if (bucati > p.bucati - rezervate(altele)) throw new Eroare(`${p.cod} este rezervată pentru ${altele[0]!.client || altele[0]!.oferta}. Eliberează întâi rezervarea.`)
  let ramas = bucati
  for (const r of ale.filter((x) => ofertaId && x.ofertaId === ofertaId)) {
    const ia = Math.min(ramas, r.bucati)
    ramas -= ia
    if (ia === r.bucati) await d.update(rezervari).set({ incheiataLa: new Date() }).where(eq(rezervari.id, r.id))
    else if (ia) await d.update(rezervari).set({ bucati: r.bucati - ia }).where(eq(rezervari.id, r.id))
  }
}

/* ---------- Tăiere, ieșiri ---------- */

const Rest = z.object({ lungimeMm: z.number().int().min(0).max(10_000), latimeMm: z.number().int().min(0).max(10_000), bucati: z.number().int().min(0).max(50), raft: text(40) })
async function ofertaPentru(d: Db, id: string | null) {
  if (!id) return null
  const [o] = esteUuid(id) ? await d.select({ id: oferte.id, act: oferte.actPentru }).from(oferte).where(eq(oferte.id, id)) : []
  if (!o || o.act) throw new Eroare('Lucrarea aleasă nu există.')
  await cereDeschisa(d, o.id)
  return o.id
}
/** Pe o lucrare predată sau anulată nu se mai pune piatră. */
async function cereDeschisa(d: Db, ofertaId: string) {
  const [l] = await d.select({ stare: lucrari.stare, numar: lucrari.numar }).from(lucrari).where(eq(lucrari.ofertaId, ofertaId))
  if (l && l.stare !== 'deschisa') throw new Eroare(`Lucrarea ${l.numar} este deja încheiată.`)
}

export async function taie(u: Utilizator, cod: string, t: { ofertaId: string | null; resturi: z.input<typeof Rest>[] }): Promise<string[]> {
  cere(u, 'taiere')
  const resturi = valideaza(z.array(Rest).max(20), t.resturi)
  return db.transaction(async (tx) => {
    const p = await dupaCod(tx, cod, true)
    cereInStoc(p)
    if (p.fel === 'dale') throw new Eroare('Dalele se scot pe bucăți, nu se taie.')
    const problema = problemaTaiere(p, resturi)
    if (problema) throw new Eroare(problema)
    const ofertaId = await ofertaPentru(tx, t.ofertaId)
    await elibereazaPentru(tx, u, p, ofertaId, 1)
    await tx.update(placi).set({ stare: 'consumata' }).where(eq(placi.id, p.id))
    await scrieMiscare(tx, u, p.id, 'taiere', toata(p), { din: p.depozitId, ofertaId })
    const coduri: string[] = []
    for (const { bucati, raft, ...d } of resturi) {
      const noi = await introduce(tx, u, {
        ...d, fel: 'rest', variantaId: p.variantaId, depozitId: p.depozitId, raft: raft || p.raft, lot: p.lot, costMpBani: p.costMpBani, consignatie: p.consignatie, furnizorId: p.furnizorId, receptieId: p.receptieId, linieId: p.linieId, parinteId: p.id, imagine: p.imagine,
      }, bucati, 'taiere', ofertaId)
      coduri.push(...noi.map((n) => n.cod))
    }
    return coduri
  })
}

const IESIRE = { consum: 'consumata', rebut: 'rebut', retur: 'returnata', lipsa: 'lipsa' } as const satisfies Partial<Record<FelMiscare, StarePlaca>>
export type FelIesire = keyof typeof IESIRE
export async function scoate(u: Utilizator, cod: string, e: { fel: FelIesire; bucati?: number; ofertaId?: string | null; motiv: string }) {
  cere(u, e.fel === 'consum' ? 'taiere' : 'stoc')
  if (!(e.fel in IESIRE)) throw new Eroare('Alege de ce iese din stoc.')
  const motiv = e.motiv.trim().slice(0, 300)
  if (e.fel !== 'consum' && !motiv) throw new Eroare('Scrie pe scurt de ce.')
  await db.transaction(async (tx) => {
    const p = await dupaCod(tx, cod, true)
    cereInStoc(p)
    const bucati = p.fel === 'dale' ? e.bucati ?? 0 : 1
    if (!Number.isInteger(bucati) || bucati < 1 || bucati > p.bucati) throw new Eroare(`Scrie câte bucăți ies, cel mult ${p.bucati}.`)
    const ofertaId = await ofertaPentru(tx, e.ofertaId || null)
    await elibereazaPentru(tx, u, p, ofertaId, bucati)
    await scrieMiscare(tx, u, p.id, e.fel, toata({ ...p, bucati }), { din: p.depozitId, ofertaId })
    // Un palet golit își păstrează ultimul număr de bucăți, ca să poată fi adus înapoi.
    await tx.update(placi).set(bucati === p.bucati ? { stare: IESIRE[e.fel] } : { bucati: p.bucati - bucati }).where(eq(placi.id, p.id))
    if (motiv) await noteaza(tx, u, 'placa', p.id, motiv)
  })
}

/** Îndreaptă o ieșire greșită. O placă din care au ieșit resturi nu se mai poate întoarce. */
export async function readu(u: Utilizator, cod: string) {
  cere(u, 'stoc')
  await db.transaction(async (tx) => {
    const p = await dupaCod(tx, cod, true)
    if (p.stare === 'stoc') throw new Eroare(`${p.cod} este deja în stoc.`)
    const [rest] = await tx.select({ cod: placi.cod }).from(placi).where(eq(placi.parinteId, p.id)).limit(1)
    if (rest) throw new Eroare(`Din ${p.cod} s-au tăiat deja resturi (${rest.cod}), deci nu se mai poate întoarce.`)
    const [dep] = await tx.select().from(depozite).where(eq(depozite.id, p.depozitId))
    if (!dep!.activ) throw new Eroare(`Depozitul ${dep!.nume} este închis.`)
    // Întoarcerea scade din consumul lucrării pe care fusese trecută.
    const [iesire] = await tx.select({ ofertaId: miscari.ofertaId }).from(miscari).where(and(eq(miscari.placaId, p.id), isNull(miscari.inDepozitId))).orderBy(desc(miscari.id)).limit(1)
    await tx.update(placi).set({ stare: 'stoc' }).where(eq(placi.id, p.id))
    await scrieMiscare(tx, u, p.id, 'corectie', toata(p), { in: p.depozitId, ofertaId: iesire?.ofertaId })
  })
}

/* ---------- Legătura cu oferta ---------- */

/** Câtă piatră cere oferta, câtă e pusă deoparte și câtă mai e liberă, pe material. */
export async function piatraOfertei(o: { id: string; corp: CorpOferta }) {
  const linii = o.corp.pachete.flatMap((p) => p.linii.filter((l) => l.variantaId && l.unitate === 'MP').map((l) => ({ id: l.variantaId!, mp: calculeazaLinie(l).cant * p.multiplicator })))
  const ids = [...new Set(linii.map((l) => l.id))]
  if (!ids.length) return []
  const [v, liber, drum, ale] = await Promise.all([
    db.select({ id: variante.id, produs: produse.nume, grosimeMm: variante.grosimeMm, finisaj: variante.finisaj, fel: produse.fel }).from(variante).innerJoin(produse, eq(produse.id, variante.produsId)).where(inArray(variante.id, ids)),
    stocLiber(db, ids), inDrum(ids),
    db.select({ id: rezervari.id, bucati: rezervari.bucati, panaLa: rezervari.panaLa, cod: placi.cod, v: placi.variantaId, l: placi.lungimeMm, w: placi.latimeMm, fel: placi.fel }).from(rezervari).innerJoin(placi, eq(placi.id, rezervari.placaId))
      .leftJoin(oferte, eq(oferte.id, rezervari.ofertaId)).where(and(eq(rezervari.ofertaId, o.id), activa())).orderBy(asc(placi.cod)),
  ])
  return v.filter((x) => x.fel === 'material').map((x) => {
    const puse = ale.filter((r) => r.v === x.id)
    return {
      variantaId: x.id, nume: numeVarianta(x.produs, x), necesar: linii.filter((l) => l.id === x.id).reduce((a, l) => a + l.mp, 0),
      rezervat: mpSutimi(puse.reduce((a, r) => a + r.l * r.w * r.bucati, 0)), liber: liber.get(x.id)?.mp ?? 0, drum: drum.get(x.id) ?? [],
      placi: puse.map((r) => ({ rezervareId: r.id, cod: r.cod, fel: r.fel, bucati: r.bucati, lungimeMm: r.l, latimeMm: r.w, panaLa: r.panaLa })),
    }
  })
}

/** Ofertele și lucrările pentru care se poate rezerva sau tăia, văzute de utilizator. Actele adiționale țin de lucrarea lor. */
export async function lucrariDeschise(u: Utilizator) {
  const toate = poate(u.rol, 'toate_ofertele') || poate(u.rol, 'taiere')
  return db.select({ id: oferte.id, numar: q<string>`coalesce(${lucrari.numar}, ${oferte.numar})`, titlu: oferte.titlu, client: clienti.nume, stare: oferte.stare }).from(oferte).innerJoin(clienti, eq(clienti.id, oferte.clientId)).leftJoin(lucrari, eq(lucrari.ofertaId, oferte.id))
    .where(and(ne(oferte.stare, 'refuzata'), isNull(oferte.actPentru), or(isNull(lucrari.id), eq(lucrari.stare, 'deschisa')), toate ? undefined : eq(oferte.responsabilId, u.id))).orderBy(desc(oferte.actualizataLa)).limit(300)
}

/** Ce piatră a mers în lucrare: bucățile ieșite, mai puțin resturile întoarse în stoc. */
export async function consumLucrare(u: Utilizator, ofertaId: string) {
  const r = await db.select({ placaId: miscari.placaId, cod: placi.cod, fel: placi.fel, v: placi.variantaId, costMpBani: placi.costMpBani, mm2: miscari.mm2, bucati: miscari.bucati, iese: q<boolean>`${miscari.inDepozitId} is null`, produs: produse.nume, grosimeMm: variante.grosimeMm, finisaj: variante.finisaj })
    .from(miscari).innerJoin(placi, eq(placi.id, miscari.placaId)).innerJoin(variante, eq(variante.id, placi.variantaId)).innerJoin(produse, eq(produse.id, variante.produsId)).where(eq(miscari.ofertaId, ofertaId)).orderBy(asc(miscari.id))
  return [...Map.groupBy(r, (x) => x.v)].map(([variantaId, m]) => {
    const placile = [...Map.groupBy(m, (x) => x.placaId).values()].map((x) => ({ cod: x[0]!.cod, fel: x[0]!.fel, mm2: x.reduce((a, y) => a + (y.iese ? y.mm2 : -y.mm2), 0), bucati: x.reduce((a, y) => a + (y.iese ? y.bucati : -y.bucati), 0), cost: x[0]!.costMpBani })).filter((x) => x.mm2 !== 0)
    return {
      variantaId, nume: numeVarianta(m[0]!.produs, m[0]!), mp: mpSutimi(placile.reduce((a, x) => a + x.mm2, 0)),
      taiate: placile.filter((x) => x.mm2 > 0).map((x) => ({ cod: x.cod, fel: x.fel, bucati: x.bucati })), resturi: placile.filter((x) => x.mm2 < 0).map((x) => x.cod),
      costBani: vedeCosturi(u) ? placile.reduce((a, x) => a + Math.sign(x.mm2) * valoareBani(Math.abs(x.mm2), x.cost ?? 0), 0) : null,
    }
  }).filter((x) => x.taiate.length || x.resturi.length)
}

/** Rezervările care expiră în zilele următoare și încă nu au ofertă acceptată. */
export async function rezervariCareExpira(u: Utilizator, panaLa: string) {
  const r = [...(await rezervariActive(db)).entries()].flatMap(([placaId, l]) => l.map((x) => ({ ...x, placaId }))).filter((x) => !x.fixa && x.panaLa <= panaLa && (x.utilizatorId === u.id || poate(u.rol, 'toate_ofertele')))
  const p = r.length ? await db.select({ id: placi.id, cod: placi.cod, produs: produse.nume }).from(placi).innerJoin(variante, eq(variante.id, placi.variantaId)).innerJoin(produse, eq(produse.id, variante.produsId)).where(inArray(placi.id, r.map((x) => x.placaId))) : []
  const nume = new Map(p.map((x) => [x.id, x]))
  return r.map((x) => ({ ...x, cod: nume.get(x.placaId)!.cod, produs: nume.get(x.placaId)!.produs })).sort((a, b) => a.panaLa.localeCompare(b.panaLa))
}

/** Stocul cum îl ține contabilitatea: metri pătrați pe articol, nu bucăți. */
export async function stocPeArticol(u: Utilizator) {
  cere(u, 'stoc')
  const [lista, dep, coduri] = await Promise.all([listaStoc(u), listaDepozite(true), db.select({ id: variante.id, cod: variante.codSaga }).from(variante)])
  const cod = new Map(coduri.map((c) => [c.id, c.cod]))
  const mp = (p: RandStoc[]) => mpSutimi(p.reduce((a, x) => a + suprafataMm2(x), 0))
  return {
    depozite: dep.map((d) => d.nume), costuri: vedeCosturi(u),
    randuri: [...Map.groupBy(lista, (p) => p.variantaId)].map(([id, p]) => ({
      cod: cod.get(id) ?? '', nume: p[0]!.nume, mp: mp(p), peDepozit: dep.map((d) => mp(p.filter((x) => x.depozitId === d.id))), consignatie: mp(p.filter((x) => x.consignatie)),
      valoareBani: p.reduce((a, x) => a + (x.consignatie || x.costMpBani === null ? 0 : valoareBani(suprafataMm2(x), x.costMpBani)), 0),
    })),
  }
}
