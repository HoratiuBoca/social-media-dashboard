import { randomBytes } from 'node:crypto'
import { alias } from 'drizzle-orm/pg-core'
import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, sql as q, type SQL } from 'drizzle-orm'
import { z } from 'zod'
import {
  clienti, db, depozite, incasari, jurnal, lucrari, lucrariPoze, MODURI_PLATA, oferte, pontaje, produse, sarcini, sarciniOameni, setari, utilaje, utilizatori, variante,
  type Db, type StareLucrare, type StareSarcina,
} from '@/db'
import { azi } from '@/lib/data'
import { conduceLucrarea, poate, vedeLucrarea } from '@/lib/drepturi'
import { convertesteBani, formatBani, rotunjesteImpartire as impart, type Moneda } from '@/lib/numere'
import { seAduna } from '@/lib/oferta/calcul'
import { cheiPiese, fisaDeLucru, mpDeLucru, type PachetLucru } from '@/lib/oferta/lucru'
import type { CorpOferta } from '@/lib/oferta/tipuri'
import type { FelSarcina } from '@/lib/program'
import { FARA_LOC, locDinText, type Loc } from '@/lib/traseu'
import { Eroare, esteUuid, negasit, noteaza, numarUrmator, type Utilizator } from './comun'
import { consumLucrare, piatraOfertei, rezervariDupaDecizie } from './stoc'

type RandOferta = typeof oferte.$inferSelect
export type Lucrare = typeof lucrari.$inferSelect & { responsabilId: string; titlu: string; clientId: string }
const LIPSA = 'Lucrarea nu există sau nu ai acces la ea.'

/* ---------- Acces ---------- */

export async function gasesteLucrarea(d: Db, u: Utilizator, id: string, blocheaza = false): Promise<Lucrare> {
  if (!esteUuid(id)) throw negasit(LIPSA)
  const c = d.select().from(lucrari).where(eq(lucrari.id, id))
  const [l] = await (blocheaza ? c.for('update') : c)
  const [o] = l ? await d.select({ responsabilId: oferte.responsabilId, titlu: oferte.titlu, clientId: oferte.clientId }).from(oferte).where(eq(oferte.id, l.ofertaId)) : []
  if (!l || !o || !vedeLucrarea(u, o.responsabilId)) throw negasit(LIPSA)
  return { ...l, ...o }
}
export const cereDeschisa = (l: { stare: StareLucrare; numar: string }) => {
  if (l.stare !== 'deschisa') throw new Eroare(`Lucrarea ${l.numar} este ${l.stare === 'anulata' ? 'anulată' : 'încheiată'}.`)
}
export async function lucrareDeCondus(d: Db, u: Utilizator, id: string, oricum = false): Promise<Lucrare> {
  const l = await gasesteLucrarea(d, u, id, true)
  if (!conduceLucrarea(u, l.responsabilId)) throw new Eroare('Nu ai dreptul să faci această modificare.', 'interzis')
  if (!oricum) cereDeschisa(l)
  return l
}

/** Variantele de piatră dintr-o comandă; serviciile au și ele mp, dar nu trec prin atelier. */
async function materialeDin(d: Db, corp: CorpOferta): Promise<Set<string>> {
  const ids = [...new Set(corp.pachete.flatMap((p) => p.linii.map((l) => l.variantaId)).filter((x): x is string => !!x))]
  const r = ids.length ? await d.select({ id: variante.id }).from(variante).innerJoin(produse, eq(produse.id, variante.produsId)).where(and(inArray(variante.id, ids), eq(produse.fel, 'material'))) : []
  return new Set(r.map((x) => x.id))
}
export const mpComanda = async (d: Db, corp: CorpOferta) => mpDeLucru(corp, await materialeDin(d, corp))

/* ---------- Deschidere, acte ---------- */

export async function deschideLucrarea(d: Db, u: Utilizator | null, o: RandOferta): Promise<string> {
  const [deja] = await d.select({ id: lucrari.id }).from(lucrari).where(eq(lucrari.ofertaId, o.id))
  if (deja) return deja.id
  const [[c], [s], [r], dep] = await Promise.all([
    d.select().from(clienti).where(eq(clienti.id, o.clientId)), d.select().from(setari), d.select({ depozitId: utilizatori.depozitId }).from(utilizatori).where(eq(utilizatori.id, o.responsabilId)),
    d.select({ id: depozite.id }).from(depozite).where(eq(depozite.activ, true)),
  ])
  const an = azi().slice(0, 4)
  const [l] = await d.insert(lucrari).values({
    numar: `L-${an}-${String(await numarUrmator(d, `L-${an}`)).padStart(4, '0')}`, ofertaId: o.id, ofertaCurentaId: o.id,
    depozitId: r?.depozitId ?? (dep.length === 1 ? dep[0]!.id : null), adresa: o.santier || [c!.adresa, c!.localitate].filter(Boolean).join(', '),
    contact: c!.contact || c!.nume, telefon: c!.telefon, avansBp: s!.avansBp, cheie: randomBytes(24).toString('base64url'),
  }).returning()
  await noteaza(d, u, 'lucrare', l!.id, `Lucrarea s-a deschis din oferta ${o.numar}.`)
  return l!.id
}

/** Pentru ofertele acceptate înainte să existe lucrările. */
export async function porneste(u: Utilizator, ofertaId: string): Promise<string> {
  if (!esteUuid(ofertaId)) throw negasit(LIPSA)
  return db.transaction(async (tx) => {
    const [o] = await tx.select().from(oferte).where(eq(oferte.id, ofertaId)).for('update')
    if (!o || o.actPentru || !conduceLucrarea(u, o.responsabilId)) throw negasit('Oferta nu există sau nu ai acces la ea.')
    if (o.stare !== 'acceptata') throw new Eroare('Lucrarea pornește după ce oferta este acceptată.')
    return deschideLucrarea(tx, u, o)
  })
}

/** La semnarea unei oferte se deschide lucrarea; la semnarea unui act, conținutul lui intră în vigoare. */
export async function dupaAcceptare(d: Db, u: Utilizator | null, o: RandOferta, corp: CorpOferta) {
  if (!o.actPentru) {
    await rezervariDupaDecizie(d, u, o.id, corp)
    await deschideLucrarea(d, u, o)
    return
  }
  const [l] = await d.select().from(lucrari).where(eq(lucrari.id, o.actPentru)).for('update')
  cereDeschisa(l!)
  const [veche] = await d.select({ corp: oferte.corp }).from(oferte).where(eq(oferte.id, l!.ofertaCurentaId))
  await rezervariDupaDecizie(d, u, l!.ofertaId, corp, veche!.corp)
  await d.update(lucrari).set({ ofertaCurentaId: o.id }).where(eq(lucrari.id, l!.id))
  const mp = await mpComanda(d, corp)
  await d.update(sarcini).set({ mp }).where(and(eq(sarcini.lucrareId, l!.id), eq(sarcini.fel, 'atelier'), ne(sarcini.stare, 'gata')))
  // O piesă cu alte dimensiuni trebuie lucrată din nou, deci își pierde bifa.
  const neschimbate = pieseNeschimbate(fisaDeLucru(veche!.corp), fisaDeLucru(corp))
  for (const s of await d.select({ id: sarcini.id, bifate: sarcini.bifate }).from(sarcini).where(and(eq(sarcini.lucrareId, l!.id), ne(sarcini.stare, 'gata')))) {
    await d.update(sarcini).set({ bifate: s.bifate.filter((c) => neschimbate.has(c)) }).where(eq(sarcini.id, s.id))
  }
  await noteaza(d, u, 'lucrare', l!.id, `Actul adițional ${o.actNr} a intrat în vigoare.`)
}
function pieseNeschimbate(a: PachetLucru[], b: PachetLucru[]): Set<string> {
  const piese = (f: PachetLucru[]) => new Map(f.flatMap((p) => p.linii.flatMap((l) => l.piese.map((x) => [x.cheie, JSON.stringify([x.lungimeMm, x.latimeMm, x.bucati, x.muchii, l.variantaId, l.muchie])] as const))))
  const vechi = piese(a)
  return new Set([...piese(b)].filter(([c, v]) => vechi.get(c) === v).map(([c]) => c))
}

/* ---------- Listă și fișă ---------- */

export type PasLucrare = { id: string; nume: string; fel: FelSarcina; stare: StareSarcina; dela: string; panaLa: string }
export type Etapa = { text: string; pas: PasLucrare | null; intarziata: boolean }
/** Etapa se citește din pași, deci nu poate rămâne în urma lucrului. */
export function etapaDin(stare: StareLucrare, pasi: PasLucrare[], zi = azi()): Etapa {
  if (stare !== 'deschisa') return { text: stare === 'anulata' ? 'Anulată' : 'Predată', pas: null, intarziata: false }
  if (!pasi.length) return { text: 'De programat', pas: null, intarziata: false }
  const pas = pasi.find((p) => p.stare === 'inceputa') ?? pasi.find((p) => p.stare !== 'gata') ?? null
  return pas ? { text: pas.nume, pas, intarziata: pasi.some((p) => p.stare !== 'gata' && p.panaLa < zi) } : { text: 'De încheiat', pas: null, intarziata: false }
}
/** Ziua în care lucrarea ajunge la client. */
export const ziuaMontajului = (pasi: PasLucrare[]) => pasi.findLast((p) => p.fel === 'montaj')?.dela ?? null

type Incasare = { bani: number; moneda: Moneda; anulataLa: Date | null }
export function situatiaBanilor(o: { totalBani: number; moneda: Moneda; curs: number }, baza: { totalBani: number }, avansBp: number, lista: Incasare[]) {
  const incasat = lista.filter((i) => !i.anulataLa).reduce((a, i) => a + convertesteBani(i.bani, i.moneda, o.moneda, o.curs), 0)
  const avans = impart(baza.totalBani, avansBp, 10_000)
  return { moneda: o.moneda, total: o.totalBani, incasat, rest: o.totalBani - incasat, avans, avansLipsa: Math.max(0, avans - incasat) }
}

const curenta = alias(oferte, 'curenta')
export async function listaLucrari(u: Utilizator, f: { incheiate?: boolean; cauta?: string } = {}) {
  const r = await db.select({
    id: lucrari.id, numar: lucrari.numar, stare: lucrari.stare, adresa: lucrari.adresa, avansBp: lucrari.avansBp, creataLa: lucrari.creataLa, incheiataLa: lucrari.incheiataLa, depozit: depozite.nume,
    titlu: oferte.titlu, client: clienti.nume, responsabil: utilizatori.nume, responsabilId: oferte.responsabilId, baza: oferte.totalBani, totalBani: curenta.totalBani, moneda: curenta.moneda, curs: curenta.curs,
  }).from(lucrari).innerJoin(oferte, eq(oferte.id, lucrari.ofertaId)).innerJoin(curenta, eq(curenta.id, lucrari.ofertaCurentaId)).innerJoin(clienti, eq(clienti.id, oferte.clientId))
    .innerJoin(utilizatori, eq(utilizatori.id, oferte.responsabilId)).leftJoin(depozite, eq(depozite.id, lucrari.depozitId))
    .where(and(f.incheiate ? ne(lucrari.stare, 'deschisa') : eq(lucrari.stare, 'deschisa'), poate(u.rol, 'lucrari') ? undefined : eq(oferte.responsabilId, u.id)))
    .orderBy(f.incheiate ? desc(lucrari.incheiataLa) : asc(lucrari.creataLa)).limit(500)
  const ids = r.map((l) => l.id)
  const [pasi, bani] = ids.length ? await Promise.all([
    db.select({ lucrareId: sarcini.lucrareId, id: sarcini.id, nume: sarcini.nume, fel: sarcini.fel, stare: sarcini.stare, dela: sarcini.dela, panaLa: sarcini.panaLa }).from(sarcini).where(inArray(sarcini.lucrareId, ids)).orderBy(asc(sarcini.ordine)),
    poate(u.rol, 'vanzari') ? db.select().from(incasari).where(inArray(incasari.lucrareId, ids)) : [],
  ]) : [[], []]
  const [peLucrare, platite] = [Map.groupBy(pasi, (p) => p.lucrareId), Map.groupBy(bani, (i) => i.lucrareId)]
  const zi = azi(), cauta = (f.cauta ?? '').trim().toLocaleLowerCase('ro')
  return r.filter((l) => !cauta || `${l.numar} ${l.titlu} ${l.client} ${l.adresa}`.toLocaleLowerCase('ro').includes(cauta)).map(({ baza, totalBani, moneda, curs, avansBp, ...l }) => {
    const ai = (peLucrare.get(l.id) ?? []).map(({ lucrareId: _, ...p }) => p)
    return { ...l, pasi: ai, etapa: etapaDin(l.stare, ai, zi), montaj: ziuaMontajului(ai), bani: poate(u.rol, 'vanzari') ? situatiaBanilor({ totalBani, moneda, curs }, { totalBani: baza }, avansBp, platite.get(l.id) ?? []) : null }
  }).sort((a, b) => (f.incheiate ? 0 : (a.montaj ?? '').localeCompare(b.montaj ?? '')))
}
export type RandLucrare = Awaited<ReturnType<typeof listaLucrari>>[number]

export async function sarcinileLucrarii(d: Db, lucrareId: string) {
  const [s, oameni, ore] = await Promise.all([
    d.select({ s: sarcini, utilaj: utilaje.nume }).from(sarcini).leftJoin(utilaje, eq(utilaje.id, sarcini.utilajId)).where(eq(sarcini.lucrareId, lucrareId)).orderBy(asc(sarcini.ordine)),
    d.select({ sarcinaId: sarciniOameni.sarcinaId, id: utilizatori.id, nume: utilizatori.nume }).from(sarciniOameni).innerJoin(sarcini, eq(sarcini.id, sarciniOameni.sarcinaId)).innerJoin(utilizatori, eq(utilizatori.id, sarciniOameni.utilizatorId)).where(eq(sarcini.lucrareId, lucrareId)).orderBy(asc(utilizatori.nume)),
    d.select({ id: pontaje.id, sarcinaId: pontaje.sarcinaId, cineId: pontaje.utilizatorId, cine: utilizatori.nume, inceputLa: pontaje.inceputLa, sfarsitLa: pontaje.sfarsitLa }).from(pontaje).innerJoin(sarcini, eq(sarcini.id, pontaje.sarcinaId)).innerJoin(utilizatori, eq(utilizatori.id, pontaje.utilizatorId)).where(eq(sarcini.lucrareId, lucrareId)).orderBy(asc(pontaje.inceputLa)),
  ])
  return s.map(({ s: x, utilaj }) => ({ ...x, utilaj, oameni: oameni.filter((o) => o.sarcinaId === x.id).map(({ sarcinaId: _, ...o }) => o), pontaje: ore.filter((p) => p.sarcinaId === x.id) }))
}
export type Sarcina = Awaited<ReturnType<typeof sarcinileLucrarii>>[number]

export const pozeLucrare = (d: Db, lucrareId: string) =>
  d.select({ id: lucrariPoze.id, imagine: lucrariPoze.imagine, nota: lucrariPoze.nota, la: lucrariPoze.la, cine: utilizatori.nume, cineId: lucrariPoze.utilizatorId, sarcinaId: lucrariPoze.sarcinaId, pas: sarcini.nume }).from(lucrariPoze)
    .innerJoin(utilizatori, eq(utilizatori.id, lucrariPoze.utilizatorId)).leftJoin(sarcini, eq(sarcini.id, lucrariPoze.sarcinaId)).where(eq(lucrariPoze.lucrareId, lucrareId)).orderBy(desc(lucrariPoze.la))

export async function fisaLucrarii(u: Utilizator, id: string) {
  const l = await gasesteLucrarea(db, u, id)
  const conduce = conduceLucrarea(u, l.responsabilId)
  const vedeBani = conduce && poate(u.rol, 'vanzari')
  const [[baza], [acum], [client], [resp], [dep], pasi, poze, istoric, acte, plati] = await Promise.all([
    db.select().from(oferte).where(eq(oferte.id, l.ofertaId)), db.select().from(oferte).where(eq(oferte.id, l.ofertaCurentaId)),
    db.select({ id: clienti.id, nume: clienti.nume, telefon: clienti.telefon, email: clienti.email }).from(clienti).where(eq(clienti.id, l.clientId)),
    db.select({ id: utilizatori.id, nume: utilizatori.nume, telefon: utilizatori.telefon }).from(utilizatori).where(eq(utilizatori.id, l.responsabilId)),
    l.depozitId ? db.select().from(depozite).where(eq(depozite.id, l.depozitId)) : [],
    sarcinileLucrarii(db, id), pozeLucrare(db, id),
    db.select({ id: jurnal.id, mesaj: jurnal.mesaj, la: jurnal.la, cine: utilizatori.nume }).from(jurnal).leftJoin(utilizatori, eq(utilizatori.id, jurnal.utilizatorId)).where(and(eq(jurnal.fel, 'lucrare'), eq(jurnal.obiectId, id))).orderBy(desc(jurnal.id)).limit(200),
    db.select({ id: oferte.id, nr: oferte.actNr, numar: oferte.numar, stare: oferte.stare, totalBani: oferte.totalBani, decisaLa: oferte.decisaLa }).from(oferte).where(eq(oferte.actPentru, id)).orderBy(asc(oferte.actNr)),
    vedeBani ? db.select({ i: incasari, cine: utilizatori.nume }).from(incasari).innerJoin(utilizatori, eq(utilizatori.id, incasari.utilizatorId)).where(eq(incasari.lucrareId, id)).orderBy(asc(incasari.data), asc(incasari.la)) : [],
  ])
  const [consum, piatra, mp] = await Promise.all([consumLucrare(u, l.ofertaId), l.stare === 'deschisa' ? piatraOfertei({ id: l.ofertaId, corp: doarAlese(acum!.corp) }) : [], mpComanda(db, acum!.corp)])
  const ultimulAct = acte.findLast((a) => a.stare === 'acceptata')
  return {
    ...l, client: client!, responsabil: resp!, depozit: dep ?? null, conduce, pasi, poze, istoric, consum, piatra: piatra.map((p) => ({ ...p, consumat: consum.find((c) => c.variantaId === p.variantaId)?.mp ?? 0 })), mp, fisa: fisaDeLucru(acum!.corp), numarOferta: baza!.numar,
    etapa: etapaDin(l.stare, pasi), montaj: ziuaMontajului(pasi),
    /** Pașii de atelier terminați înaintea ultimului act: poate trebuie reluați. */
    deVerificat: l.stare === 'deschisa' && ultimulAct?.decisaLa ? pasi.filter((p) => p.fel === 'atelier' && p.terminataLa && p.terminataLa < ultimulAct.decisaLa!).map((p) => p.nume) : [],
    acte: conduce ? acte : [],
    bani: vedeBani ? { ...situatiaBanilor(acum!, baza!, l.avansBp, plati.map((p) => p.i)), curs: acum!.curs, plati: plati.map(({ i, cine }) => ({ ...i, cine })) } : null,
  }
}
/** Variantele pe care clientul nu le-a ales nu cer piatră. */
export const doarAlese = (corp: CorpOferta): CorpOferta => ({ pachete: corp.pachete.filter(seAduna) })
export type FisaLucrarii = Awaited<ReturnType<typeof fisaLucrarii>>

/* ---------- Date, încasări, anulare ---------- */

const t = (max: number) => z.string().trim().max(max)
const Date_ = z.object({ adresa: t(300), contact: t(160), telefon: t(40), note: t(4000), depozitId: z.string(), harta: t(1000), avansBp: z.number().int().min(0).max(10_000) })
export async function salveazaLucrarea(u: Utilizator, id: string, intrare: z.input<typeof Date_>) {
  const r = Date_.safeParse(intrare)
  if (!r.success) throw new Eroare(r.error.issues[0]!.message)
  const { harta, depozitId, ...date } = r.data
  const loc = harta ? locDinText(harta) : null
  if (harta && !loc) throw new Eroare(FARA_LOC)
  await db.transaction(async (tx) => {
    const l = await lucrareDeCondus(tx, u, id)
    if (depozitId) {
      const [d] = esteUuid(depozitId) ? await tx.select({ id: depozite.id }).from(depozite).where(eq(depozite.id, depozitId)) : []
      if (!d) throw new Eroare('Alege atelierul.')
    }
    await tx.update(lucrari).set({ ...date, depozitId: depozitId || null, loc }).where(eq(lucrari.id, l.id))
    await noteaza(tx, u, 'lucrare', id, 'A modificat datele lucrării.')
  })
}
/** Locul salvat de pe telefon, la fața locului. Îl poate pune oricine lucrează la ea. */
export async function salveazaLocul(u: Utilizator, id: string, loc: Loc) {
  const bun = locDinText(`${Number(loc.lat).toFixed(6)}, ${Number(loc.lng).toFixed(6)}`)
  if (!bun) throw new Eroare('Telefonul nu a dat un loc valabil.')
  await db.transaction(async (tx) => {
    const l = await gasesteLucrarea(tx, u, id, true)
    cereDeschisa(l)
    await tx.update(lucrari).set({ loc: bun }).where(eq(lucrari.id, id))
    await noteaza(tx, u, 'lucrare', id, 'A salvat locul pe hartă.')
  })
}

const DateIncasare = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Alege data încasării.'), bani: z.number('Scrie suma.').int().min(1, 'Scrie suma.').max(100_000_000_000),
  moneda: z.enum(['RON', 'EUR']), mod: z.enum(MODURI_PLATA), document: t(80),
})
export async function noteazaIncasarea(u: Utilizator, id: string, intrare: z.input<typeof DateIncasare>) {
  const r = DateIncasare.safeParse(intrare)
  if (!r.success) throw new Eroare(r.error.issues[0]!.message)
  if (r.data.data > azi()) throw new Eroare('Data încasării nu poate fi în viitor.')
  await db.transaction(async (tx) => {
    // Banii mai vin și după predare.
    const l = await lucrareDeCondus(tx, u, id, true)
    await tx.insert(incasari).values({ ...r.data, lucrareId: l.id, utilizatorId: u.id })
    await noteaza(tx, u, 'lucrare', id, 'A notat o încasare.')
    await noteaza(tx, u, 'oferta', l.ofertaId, `A notat o încasare de ${formatBani(r.data.bani, r.data.moneda)}.`)
  })
}
export async function anuleazaIncasarea(u: Utilizator, id: string, incasareId: string) {
  await db.transaction(async (tx) => {
    const l = await lucrareDeCondus(tx, u, id, true)
    const [i] = esteUuid(incasareId) ? await tx.update(incasari).set({ anulataLa: new Date() }).where(and(eq(incasari.id, incasareId), eq(incasari.lucrareId, id), isNull(incasari.anulataLa))).returning() : []
    if (!i) throw new Eroare('Încasarea este deja anulată.')
    await noteaza(tx, u, 'lucrare', id, 'A anulat o încasare.')
    await noteaza(tx, u, 'oferta', l.ofertaId, `A anulat încasarea de ${formatBani(i.bani, i.moneda)}.`)
  })
}

/** Un cronometru uitat pornit se oprește la 10 ore. */
export const ORE_MAX = 10
export const oprestePontaje = (d: Db, unde: SQL | undefined) =>
  d.update(pontaje).set({ sfarsitLa: q`least(now(), ${pontaje.inceputLa} + ${`${ORE_MAX} hours`}::interval)` }).where(and(unde, isNull(pontaje.sfarsitLa))).returning({ id: pontaje.id })

export async function inchideTot(d: Db, u: Utilizator | null, l: { id: string; ofertaId: string }, stare: 'terminata' | 'anulata', motiv = '') {
  const acum = new Date()
  const ale = d.select({ id: sarcini.id }).from(sarcini).where(eq(sarcini.lucrareId, l.id))
  await oprestePontaje(d, inArray(pontaje.sarcinaId, ale))
  await rezervariDupaDecizie(d, u, l.ofertaId, null)
  await d.update(oferte).set({ stare: 'refuzata', decisaLa: acum, motivRefuz: stare === 'anulata' ? 'Lucrarea a fost anulată.' : 'Lucrarea a fost predată.' }).where(and(eq(oferte.actPentru, l.id), inArray(oferte.stare, ['ciorna', 'aprobare', 'trimisa'])))
  await d.update(lucrari).set({ stare, incheiataLa: acum, motivAnulare: motiv }).where(eq(lucrari.id, l.id))
}
export async function anuleazaLucrarea(u: Utilizator, id: string, motiv: string) {
  const m = motiv.trim().slice(0, 500)
  if (!m) throw new Eroare('Scrie pe scurt de ce se anulează.')
  await db.transaction(async (tx) => {
    const l = await lucrareDeCondus(tx, u, id)
    await inchideTot(tx, u, l, 'anulata', m)
    await noteaza(tx, u, 'lucrare', id, `A anulat lucrarea: ${m}`)
  })
}

/** Lucrarea unei oferte, pentru legăturile de pe pagina ei. */
export async function lucrareaOfertei(o: { id: string; actPentru: string | null }) {
  const [l] = await db.select({ id: lucrari.id, numar: lucrari.numar, ofertaId: lucrari.ofertaId, ofertaCurentaId: lucrari.ofertaCurentaId, stare: lucrari.stare, corp: curenta.corp }).from(lucrari).innerJoin(curenta, eq(curenta.id, lucrari.ofertaCurentaId)).where(o.actPentru ? eq(lucrari.id, o.actPentru) : eq(lucrari.ofertaId, o.id))
  return l ? { ...l, corp: doarAlese(l.corp) } : null
}
export const toateBifate = (corp: PachetLucru[], bifate: readonly string[]) => cheiPiese(corp).every((c) => bifate.includes(c))
export const actDeschis = (d: Db, lucrareId: string) =>
  d.select({ id: oferte.id }).from(oferte).where(and(eq(oferte.actPentru, lucrareId), isNotNull(oferte.actNr), inArray(oferte.stare, ['ciorna', 'aprobare', 'trimisa']))).limit(1)
