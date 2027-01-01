import { and, asc, eq, gte, inArray, isNull, lte, ne } from 'drizzle-orm'
import { z } from 'zod'
import { clienti, db, fluxuri, lucrari, oferte, sarcini, sarciniOameni, utilaje, utilizatori, zileBlocate, type Db } from '@/db'
import { adaugaZile, azi, formatZi, ziDin } from '@/lib/data'
import { conduceLucrarea, poate, vedeLucrarea } from '@/lib/drepturi'
import {
  ancora, calendar, durataPas, FELURI_SARCINA, luniDin, mpPeZi, pasLucrator, primaLucratoare, primaZiMontaj, programInapoi, sarbatoare, sfarsit, ziuaSaptamanii, zileSarcina,
  type Calendar, type FelSarcina, type Interval, type PasCuDurata, type PasFlux,
} from '@/lib/program'
import { cere, Eroare, esteUuid, negasit, noteaza, type Utilizator } from './comun'
import { lucrareDeCondus, mpComanda, type Lucrare } from './lucrari'

const t = (max: number) => z.string().trim().max(max)
const valideaza = <T extends z.ZodType>(schema: T, v: z.input<T>): z.output<T> => {
  const r = schema.safeParse(v)
  if (!r.success) throw new Eroare(r.error.issues[0]!.message)
  return r.data
}
const Zi = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Alege ziua.').refine((v) => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v), 'Alege ziua.')
const Ora = z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d)?$/, 'Scrie ora ca 09:30.')

/* ---------- Zile blocate, utilaje, fluxuri ---------- */

export const listaZileBlocate = (d: Db = db, dela = adaugaZile(azi(), -400)) => d.select().from(zileBlocate).where(gte(zileBlocate.zi, dela)).orderBy(asc(zileBlocate.zi))
const calendarulFirmei = async (d: Db): Promise<Calendar> => calendar((await listaZileBlocate(d)).map((z) => z.zi))

/** Întoarce câte sarcini neterminate cad în perioada blocată, ca să poată fi mutate. */
export async function blocheaza(u: Utilizator, dela: string, panaLa: string, motiv: string): Promise<number> {
  cere(u, 'planificare')
  const [a, b] = [valideaza(Zi, dela), valideaza(Zi, panaLa || dela)]
  if (a < azi()) throw new Eroare('Alege o zi de azi înainte.')
  if (b < a || adaugaZile(a, 60) < b) throw new Eroare('Alege o perioadă de cel mult 60 de zile.')
  return db.transaction(async (tx) => {
    for (let zi = a; zi <= b; zi = adaugaZile(zi, 1)) await tx.insert(zileBlocate).values({ zi, motiv: motiv.trim().slice(0, 120) }).onConflictDoUpdate({ target: zileBlocate.zi, set: { motiv: motiv.trim().slice(0, 120) } })
    await noteaza(tx, u, 'setari', '1', a === b ? `A blocat ziua de ${formatZi(a)}.` : `A blocat perioada ${formatZi(a)} – ${formatZi(b)}.`)
    return (await tx.select({ id: sarcini.id }).from(sarcini).innerJoin(lucrari, eq(lucrari.id, sarcini.lucrareId)).where(and(eq(lucrari.stare, 'deschisa'), ne(sarcini.stare, 'gata'), lte(sarcini.dela, b), gte(sarcini.panaLa, a)))).length
  })
}
export async function deblocheaza(u: Utilizator, zi: string) {
  cere(u, 'planificare')
  const [r] = await db.delete(zileBlocate).where(eq(zileBlocate.zi, valideaza(Zi, zi))).returning()
  if (r) await noteaza(db, u, 'setari', '1', `A deblocat ziua de ${formatZi(zi)}.`)
}

export const listaUtilaje = (toate = false, d: Db = db) => d.select().from(utilaje).where(toate ? undefined : eq(utilaje.activ, true)).orderBy(asc(utilaje.nume))
const DateUtilaj = z.object({ nume: t(80).min(1, 'Scrie numele utilajului.'), depozitId: z.uuid().nullable(), mpPeZi: z.number().int().min(1, 'Scrie câți mp duce pe zi.').max(1_000_000).nullable(), activ: z.boolean() })
export async function salveazaUtilaj(u: Utilizator, id: string | null, intrare: z.input<typeof DateUtilaj>) {
  cere(u, 'setari')
  const date = valideaza(DateUtilaj, intrare)
  const [dublu] = await db.select({ id: utilaje.id }).from(utilaje).where(and(eq(utilaje.nume, date.nume), id ? ne(utilaje.id, id) : undefined))
  if (dublu) throw new Eroare('Există deja un utilaj cu acest nume.')
  if (id) await db.update(utilaje).set(date).where(eq(utilaje.id, id))
  else await db.insert(utilaje).values(date)
  await noteaza(db, u, 'setari', '1', `A salvat utilajul ${date.nume}.`)
}

export const listaFluxuri = (toate = false, d: Db = db) => d.select().from(fluxuri).where(toate ? undefined : eq(fluxuri.activ, true)).orderBy(asc(fluxuri.nume))
const DateFlux = z.object({
  nume: t(80).min(1, 'Scrie numele fluxului.'), implicit: z.boolean(), activ: z.boolean(),
  pasi: z.array(z.object({
    nume: t(60).min(1, 'Fiecare pas are nevoie de un nume.'), fel: z.enum(FELURI_SARCINA), zile: z.number().int().min(1, 'Un pas ține cel puțin o zi.').max(60), pauza: z.number().int().min(0).max(60),
    utilajId: z.uuid().nullable(), omId: z.uuid().nullable(),
  })).min(1, 'Adaugă cel puțin un pas.').max(12, 'Un flux are cel mult 12 pași.').refine((p) => p.some((x) => x.fel === 'montaj'), 'Fluxul are nevoie de un pas de montaj sau de predare: acolo semnează clientul.'),
})
export async function salveazaFlux(u: Utilizator, id: string | null, intrare: z.input<typeof DateFlux>) {
  cere(u, 'setari')
  const date = valideaza(DateFlux, intrare)
  await db.transaction(async (tx) => {
    const toate = await tx.select().from(fluxuri).for('update')
    if (toate.some((f) => f.nume === date.nume && f.id !== id)) throw new Eroare('Există deja un flux cu acest nume.')
    if (!date.activ && date.implicit) throw new Eroare('Fluxul implicit nu poate fi oprit.')
    if (!date.implicit && !toate.some((f) => f.implicit && f.id !== id)) throw new Eroare('Un flux trebuie să rămână implicit. Alege-l întâi pe altul.')
    if (date.implicit) await tx.update(fluxuri).set({ implicit: false }).where(eq(fluxuri.implicit, true))
    if (id) await tx.update(fluxuri).set(date).where(eq(fluxuri.id, id))
    else await tx.insert(fluxuri).values(date)
    await noteaza(tx, u, 'setari', '1', `A salvat fluxul ${date.nume}.`)
  })
}

const ORDINE_ROL: Record<string, number> = { montator: 0, atelier: 1, gestionar: 2, vanzator: 3, manager: 4, admin: 5 }
/** Oamenii care pot fi trecuți pe o sarcină, întâi cei din atelier și de la montaj. */
export const oameni = async (d: Db = db) =>
  (await d.select({ id: utilizatori.id, nume: utilizatori.nume, rol: utilizatori.rol, depozitId: utilizatori.depozitId }).from(utilizatori).where(eq(utilizatori.activ, true)).orderBy(asc(utilizatori.nume)))
    .sort((a, b) => ORDINE_ROL[a.rol]! - ORDINE_ROL[b.rol]!)
async function oameniValizi(d: Db, ids: string[]): Promise<string[]> {
  const unici = [...new Set(ids.filter(Boolean))]
  if (!unici.length) return []
  if (!unici.every(esteUuid)) throw new Eroare('Alege oamenii din listă.')
  const r = await d.select({ id: utilizatori.id }).from(utilizatori).where(and(inArray(utilizatori.id, unici), eq(utilizatori.activ, true)))
  if (r.length !== unici.length) throw new Eroare('Un om ales nu mai are cont activ.')
  return unici
}

/* ---------- Programarea unei lucrări ---------- */

const cereZiLibera = async (d: Db, ...zile: string[]) => {
  const [b] = await d.select().from(zileBlocate).where(inArray(zileBlocate.zi, zile)).limit(1)
  if (b) throw new Eroare(`Ziua de ${formatZi(b.zi)} este blocată${b.motiv ? `: ${b.motiv}` : ''}.`)
}
const PREA_DEVREME = (zi: string) => `Nu este destul timp până atunci. Prima zi posibilă este ${formatZi(zi)}.`

/** Datele pașilor pentru o zi de montaj. Înghesuit înseamnă că pașii care ar fi trebuit să înceapă deja pornesc din prima zi liberă. */
function aseaza(pasi: PasCuDurata[], montaj: string, dela: string, c: Calendar, inghesuit: boolean): { date: Interval[]; prima: string; incape: boolean } {
  const prima = primaZiMontaj(pasi, dela, c)
  const date = programInapoi(pasi, montaj, c)
  const incape = !date.length || date[0]!.dela >= dela
  if (incape || !inghesuit) return { date, prima, incape }
  const start = primaLucratoare(dela, c)
  return { prima, incape, date: date.map((x, i) => (i >= ancora(pasi) || x.dela >= start ? x : { dela: start < montaj ? start : montaj, panaLa: x.panaLa >= start ? x.panaLa : start < montaj ? start : montaj })) }
}

const Programare = z.object({ fluxId: z.uuid('Alege fluxul.'), montaj: Zi, ora: Ora, oraPana: Ora, oameni: z.array(z.string()).max(20), inghesuit: z.boolean() })
async function pasiiFluxului(d: Db, l: Lucrare, fluxId: string) {
  const [f] = esteUuid(fluxId) ? await d.select().from(fluxuri).where(and(eq(fluxuri.id, fluxId), eq(fluxuri.activ, true))) : []
  if (!f) throw new Eroare('Alege fluxul.')
  const [[o], masini, activi] = await Promise.all([d.select({ corp: oferte.corp }).from(oferte).where(eq(oferte.id, l.ofertaCurentaId)), listaUtilaje(false, d), oameni(d)])
  const mp = await mpComanda(d, o!.corp)
  return f.pasi.map((p) => {
    const utilaj = masini.find((m) => m.id === p.utilajId)
    return { ...p, utilajId: utilaj?.id ?? null, omId: activi.some((a) => a.id === p.omId) ? p.omId : null, mp: p.fel === 'atelier' ? mp : 0, zile: durataPas(p.zile, p.fel === 'atelier' ? mp : 0, utilaj?.mpPeZi ?? null) }
  })
}

/** Ce ar ieși dacă montajul ar fi în ziua aleasă, înainte de a salva ceva. */
export async function previzualizare(u: Utilizator, lucrareId: string, fluxId: string, montaj: string | null) {
  const l = await lucrareDeCondus(db, u, lucrareId)
  const [pasi, c] = [await pasiiFluxului(db, l, fluxId), await calendarulFirmei(db)]
  const prima = primaZiMontaj(pasi, azi(), c)
  const zi = montaj ? valideaza(Zi, montaj) : prima
  const r = aseaza(pasi, zi, azi(), c, true)
  return { montaj: zi, prima, incape: r.incape, pasi: pasi.map((p, i) => ({ nume: p.nume, fel: p.fel, zile: p.zile, mp: p.mp, ...r.date[i]! })) }
}

export async function programeaza(u: Utilizator, lucrareId: string, intrare: z.input<typeof Programare>) {
  const p = valideaza(Programare, intrare)
  if (p.montaj < azi()) throw new Eroare('Ziua montajului a trecut.')
  await db.transaction(async (tx) => {
    const l = await lucrareDeCondus(tx, u, lucrareId)
    const [deja] = await tx.select({ id: sarcini.id }).from(sarcini).where(eq(sarcini.lucrareId, l.id)).limit(1)
    if (deja) throw new Eroare('Lucrarea are deja un program.')
    await cereZiLibera(tx, p.montaj)
    const pasi = await pasiiFluxului(tx, l, p.fluxId)
    const r = aseaza(pasi, p.montaj, azi(), await calendarulFirmei(tx), p.inghesuit)
    if (!r.incape && !p.inghesuit) throw new Eroare(PREA_DEVREME(r.prima))
    const echipa = await oameniValizi(tx, p.oameni)
    const a = ancora(pasi)
    for (const [i, x] of pasi.entries()) {
      const [s] = await tx.insert(sarcini).values({
        lucrareId: l.id, ordine: i + 1, nume: x.nume, fel: x.fel, ...r.date[i]!, zile: x.zile, pauza: x.pauza, utilajId: x.utilajId, mp: x.mp, ...(i === a ? { ora: p.ora, oraPana: p.oraPana } : {}),
      }).returning({ id: sarcini.id })
      const ai = i === a && echipa.length ? echipa : x.omId ? [x.omId] : []
      if (ai.length) await tx.insert(sarciniOameni).values(ai.map((utilizatorId) => ({ sarcinaId: s!.id, utilizatorId })))
    }
    await noteaza(tx, u, 'lucrare', l.id, `A programat montajul pe ${formatZi(p.montaj)}.`)
  })
}

/** Mută montajul și, odată cu el, toți pașii neîncepuți. */
export async function mutaMontajul(u: Utilizator, lucrareId: string, montaj: string, inghesuit: boolean) {
  valideaza(Zi, montaj)
  if (montaj < azi()) throw new Eroare('Ziua montajului a trecut.')
  await db.transaction(async (tx) => {
    const l = await lucrareDeCondus(tx, u, lucrareId)
    const toti = await tx.select().from(sarcini).where(eq(sarcini.lucrareId, l.id)).orderBy(asc(sarcini.ordine))
    if (!toti.length) throw new Eroare('Lucrarea nu are încă un program.')
    if (toti[ancora(toti)]!.stare !== 'programata') throw new Eroare('Montajul a început deja.')
    await cereZiLibera(tx, montaj)
    const c = await calendarulFirmei(tx)
    const pasi = toti.filter((s) => s.stare === 'programata')
    const dinainte = toti.slice(0, toti.indexOf(pasi[0]!)).at(-1)
    const dupa = dinainte ? pasLucrator(dinainte.terminataLa ? ziDin(dinainte.terminataLa) : dinainte.panaLa, 1 + dinainte.pauza, c) : azi()
    const r = aseaza(pasi, montaj, dupa > azi() ? dupa : azi(), c, inghesuit)
    if (!r.incape && !inghesuit) throw new Eroare(PREA_DEVREME(r.prima))
    for (const [i, s] of pasi.entries()) {
      const d = r.date[i]!
      if (d.dela !== s.dela || d.panaLa !== s.panaLa) await tx.update(sarcini).set({ ...d, confirmare: '', confirmareMesaj: '' }).where(eq(sarcini.id, s.id))
    }
    await noteaza(tx, u, 'lucrare', l.id, `A mutat montajul pe ${formatZi(montaj)}.`)
  })
}

/* ---------- O singură sarcină ---------- */

async function sarcinaDeCondus(d: Db, u: Utilizator, id: string) {
  const [x] = esteUuid(id) ? await d.select().from(sarcini).where(eq(sarcini.id, id)) : []
  if (!x) throw negasit('Sarcina nu există.')
  const l = await lucrareDeCondus(d, u, x.lucrareId)
  // Citită din nou după ce lucrarea e blocată, ca două modificări deodată să nu se calce.
  const [s] = await d.select().from(sarcini).where(eq(sarcini.id, id))
  if (!s) throw negasit('Sarcina nu există.')
  return { s, l }
}
const vizita = (s: { dela: string; ora: string; oraPana: string }) => `${s.dela} ${s.ora} ${s.oraPana}`

/** Trasă cu mouse-ul în altă zi, pe alt utilaj sau la alt om. Mută doar sarcina aceasta. */
export async function mutaSarcina(u: Utilizator, id: string, unde: { dela: string; utilajId?: string | null; om?: { dinId: string | null; inId: string | null } }) {
  valideaza(Zi, unde.dela)
  await db.transaction(async (tx) => {
    const { s, l } = await sarcinaDeCondus(tx, u, id)
    if (s.stare === 'gata') throw new Eroare('Sarcina este deja gata.')
    if (unde.dela !== s.dela) {
      if (unde.dela < azi()) throw new Eroare('Alege o zi de azi înainte.')
      await cereZiLibera(tx, unde.dela)
      await tx.update(sarcini).set({ dela: unde.dela, panaLa: sfarsit(unde.dela, s.zile, await calendarulFirmei(tx)), confirmare: '', confirmareMesaj: '' }).where(eq(sarcini.id, id))
      await noteaza(tx, u, 'lucrare', l.id, `A mutat „${s.nume}” din ${formatZi(s.dela)} în ${formatZi(unde.dela)}.`)
    }
    if (unde.utilajId !== undefined && unde.utilajId !== s.utilajId) {
      await cereUtilaj(tx, unde.utilajId)
      await tx.update(sarcini).set({ utilajId: unde.utilajId }).where(eq(sarcini.id, id))
    }
    if (unde.om && unde.om.dinId !== unde.om.inId) {
      if (unde.om.dinId) await tx.delete(sarciniOameni).where(and(eq(sarciniOameni.sarcinaId, id), eq(sarciniOameni.utilizatorId, unde.om.dinId)))
      for (const utilizatorId of await oameniValizi(tx, unde.om.inId ? [unde.om.inId] : [])) await tx.insert(sarciniOameni).values({ sarcinaId: id, utilizatorId }).onConflictDoNothing()
    }
  })
}
async function cereUtilaj(d: Db, id: string | null) {
  if (!id) return
  const [m] = esteUuid(id) ? await d.select({ id: utilaje.id }).from(utilaje).where(eq(utilaje.id, id)) : []
  if (!m) throw new Eroare('Alege utilajul din listă.')
}

const DateSarcina = z.object({
  nume: t(60).min(1, 'Scrie numele sarcinii.'), dela: Zi, zile: z.number('Scrie câte zile ține.').int().min(1, 'O sarcină ține cel puțin o zi.').max(250), ora: Ora, oraPana: Ora,
  utilajId: z.string().nullable(), oameni: z.array(z.string()).max(20), note: t(2000),
}).refine((s) => !s.ora || !s.oraPana || s.ora < s.oraPana, 'Ora de sfârșit este înaintea celei de început.')
export type DateSarcina = z.input<typeof DateSarcina>

export async function salveazaSarcina(u: Utilizator, id: string, intrare: DateSarcina) {
  const { oameni: cine, ...d } = valideaza(DateSarcina, intrare)
  await db.transaction(async (tx) => {
    const { s, l } = await sarcinaDeCondus(tx, u, id)
    if (s.stare === 'gata') throw new Eroare('Sarcina este deja gata.')
    if (d.dela !== s.dela) {
      if (d.dela < azi()) throw new Eroare('Alege o zi de azi înainte.')
      await cereZiLibera(tx, d.dela)
    }
    await cereUtilaj(tx, d.utilajId || null)
    const echipa = await oameniValizi(tx, cine)
    await tx.update(sarcini).set({ ...d, utilajId: d.utilajId || null, panaLa: sfarsit(d.dela, d.zile, await calendarulFirmei(tx)), ...(vizita(d) !== vizita(s) ? { confirmare: '', confirmareMesaj: '' } : {}) }).where(eq(sarcini.id, id))
    await tx.delete(sarciniOameni).where(eq(sarciniOameni.sarcinaId, id))
    if (echipa.length) await tx.insert(sarciniOameni).values(echipa.map((utilizatorId) => ({ sarcinaId: id, utilizatorId })))
    await noteaza(tx, u, 'lucrare', l.id, d.dela !== s.dela ? `A mutat „${s.nume}” din ${formatZi(s.dela)} în ${formatZi(d.dela)}.` : `A modificat „${d.nume}”.`)
  })
}

export async function adaugaSarcina(u: Utilizator, lucrareId: string, fel: FelSarcina, intrare: DateSarcina): Promise<string> {
  const { oameni: cine, ...d } = valideaza(DateSarcina, intrare)
  if (!FELURI_SARCINA.includes(fel)) throw new Eroare('Alege felul sarcinii.')
  if (d.dela < azi()) throw new Eroare('Alege o zi de azi înainte.')
  return db.transaction(async (tx) => {
    const l = await lucrareDeCondus(tx, u, lucrareId)
    await cereZiLibera(tx, d.dela)
    await cereUtilaj(tx, d.utilajId || null)
    const echipa = await oameniValizi(tx, cine)
    const ale = await tx.select({ id: sarcini.id, ordine: sarcini.ordine, dela: sarcini.dela }).from(sarcini).where(eq(sarcini.lucrareId, l.id)).orderBy(asc(sarcini.ordine))
    // Intră în ordinea zilelor, ca banda lucrării să se citească de la stânga la dreapta.
    const inainte = ale.filter((x) => x.dela <= d.dela).length
    for (const [i, x] of ale.entries()) { const ordine = i < inainte ? i + 1 : i + 2; if (x.ordine !== ordine) await tx.update(sarcini).set({ ordine }).where(eq(sarcini.id, x.id)) }
    const [o] = fel === 'atelier' ? await tx.select({ corp: oferte.corp }).from(oferte).where(eq(oferte.id, l.ofertaCurentaId)) : []
    const [s] = await tx.insert(sarcini).values({ ...d, fel, lucrareId: l.id, ordine: inainte + 1, utilajId: d.utilajId || null, panaLa: sfarsit(d.dela, d.zile, await calendarulFirmei(tx)), mp: o ? await mpComanda(tx, o.corp) : 0 }).returning({ id: sarcini.id })
    if (echipa.length) await tx.insert(sarciniOameni).values(echipa.map((utilizatorId) => ({ sarcinaId: s!.id, utilizatorId })))
    await noteaza(tx, u, 'lucrare', l.id, `A adăugat „${d.nume}” pe ${formatZi(d.dela)}.`)
    return s!.id
  })
}

export async function stergeSarcina(u: Utilizator, id: string) {
  await db.transaction(async (tx) => {
    const { s, l } = await sarcinaDeCondus(tx, u, id)
    if (s.stare !== 'programata') throw new Eroare('Sarcina a fost deja începută.')
    if (s.fel === 'montaj') {
      const montaje = await tx.select({ id: sarcini.id }).from(sarcini).where(and(eq(sarcini.lucrareId, l.id), eq(sarcini.fel, 'montaj')))
      if (montaje.length === 1) throw new Eroare('Montajul nu se poate șterge: acolo semnează clientul.')
    }
    await tx.delete(sarcini).where(eq(sarcini.id, id))
    await noteaza(tx, u, 'lucrare', l.id, `A șters „${s.nume}”.`)
  })
}

/* ---------- Săptămâna ---------- */

export async function saptamana(u: Utilizator, zi: string, depozitId?: string) {
  const luni = luniDin(/^\d{4}-\d{2}-\d{2}$/.test(zi) && !Number.isNaN(Date.parse(zi)) ? zi : azi())
  const duminica = adaugaZile(luni, 6)
  const unde = depozitId && esteUuid(depozitId) ? eq(lucrari.depozitId, depozitId) : undefined
  const rand = {
    id: sarcini.id, lucrareId: sarcini.lucrareId, numar: lucrari.numar, titlu: oferte.titlu, client: clienti.nume, adresa: lucrari.adresa, nume: sarcini.nume, fel: sarcini.fel, stare: sarcini.stare, dela: sarcini.dela, panaLa: sarcini.panaLa,
    zile: sarcini.zile, ora: sarcini.ora, oraPana: sarcini.oraPana, utilajId: sarcini.utilajId, mp: sarcini.mp, note: sarcini.note, confirmare: sarcini.confirmare, responsabilId: oferte.responsabilId,
  }
  const dinSarcini = () => db.select(rand).from(sarcini).innerJoin(lucrari, eq(lucrari.id, sarcini.lucrareId)).innerJoin(oferte, eq(oferte.id, lucrari.ofertaId)).innerJoin(clienti, eq(clienti.id, oferte.clientId))
  const [r, blocate, masini, activi, faraProgram] = await Promise.all([
    dinSarcini().where(and(ne(lucrari.stare, 'anulata'), lte(sarcini.dela, duminica), gte(sarcini.panaLa, luni), unde)).orderBy(asc(sarcini.dela), asc(sarcini.ora), asc(lucrari.numar)),
    listaZileBlocate(), listaUtilaje(), oameni(),
    db.select({ id: lucrari.id, numar: lucrari.numar, titlu: oferte.titlu, client: clienti.nume, responsabilId: oferte.responsabilId }).from(lucrari).innerJoin(oferte, eq(oferte.id, lucrari.ofertaId)).innerJoin(clienti, eq(clienti.id, oferte.clientId))
      .leftJoin(sarcini, eq(sarcini.lucrareId, lucrari.id)).where(and(eq(lucrari.stare, 'deschisa'), unde, isNull(sarcini.id))).orderBy(asc(lucrari.creataLa)),
  ])
  const cine = r.length ? await db.select({ sarcinaId: sarciniOameni.sarcinaId, id: utilizatori.id, nume: utilizatori.nume }).from(sarciniOameni).innerJoin(utilizatori, eq(utilizatori.id, sarciniOameni.utilizatorId)).where(inArray(sarciniOameni.sarcinaId, r.map((s) => s.id))).orderBy(asc(utilizatori.nume)) : []
  const c = calendar(blocate.map((b) => b.zi))
  const acum = azi()
  const lista = r.map(({ responsabilId, ...s }) => {
    const lucru = zileSarcina(s, c)
    const conduce = conduceLucrarea(u, responsabilId)
    const x = { ...s, oameni: cine.filter((o) => o.sarcinaId === s.id).map(({ sarcinaId: _, ...o }) => o), lucru: lucru.filter((z) => z >= luni && z <= duminica), mpZi: mpPeZi(s.mp, lucru.length), conduce, vede: true, intarziata: s.stare !== 'gata' && s.panaLa < acum }
    // Vânzătorul vede că locul este ocupat, nu și a cui este lucrarea.
    return vedeLucrarea(u, responsabilId) ? x : { ...x, lucrareId: '', numar: '', titlu: 'Altă lucrare', client: '', adresa: '', note: '', vede: false }
  })
  const zile = Array.from({ length: 7 }, (_, i) => adaugaZile(luni, i)).map((z) => ({
    zi: z, libera: !c(z), motiv: blocate.find((b) => b.zi === z)?.motiv ?? sarbatoare(z) ?? '', blocata: blocate.some((b) => b.zi === z),
    mp: lista.filter((s) => s.fel === 'atelier' && s.utilajId && s.lucru.includes(z)).reduce((a, s) => a + s.mpZi, 0), montaje: lista.filter((s) => s.fel === 'montaj' && s.lucru.includes(z)).length,
  })).filter((z) => ziuaSaptamanii(z.zi) < 7 || lista.some((s) => s.lucru.includes(z.zi)))
  return {
    luni, zile, sarcini: lista, utilaje: masini.filter((m) => !depozitId || !m.depozitId || m.depozitId === depozitId), oameni: activi.filter((o) => ['atelier', 'montator', 'gestionar'].includes(o.rol) || cine.some((x) => x.id === o.id)), toti: activi,
    faraProgram: faraProgram.filter((l) => conduceLucrarea(u, l.responsabilId)).map(({ responsabilId: _, ...l }) => l), blocate: blocate.filter((b) => b.zi >= acum), poateBloca: poate(u.rol, 'planificare'),
  }
}
export type Saptamana = Awaited<ReturnType<typeof saptamana>>
export type SarcinaInProgram = Saptamana['sarcini'][number]
