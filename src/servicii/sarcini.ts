import { and, asc, desc, eq, gte, inArray, isNull, lte, ne, sql as q } from 'drizzle-orm'
import { clienti, db, depozite, lucrari, lucrariPoze, oferte, pontaje, sarcini, sarciniOameni, utilaje, utilizatori, type Db, type ProcesVerbal } from '@/db'
import { adaugaZile, azi, formatZi } from '@/lib/data'
import { conduceLucrarea, poateLucra } from '@/lib/drepturi'
import { cheiPiese, fisaDeLucru } from '@/lib/oferta/lucru'
import { ancora } from '@/lib/program'
import { distanta, linkTraseu, ordineTraseu } from '@/lib/traseu'
import { cere, Eroare, esteUuid, negasit, noteaza, type Utilizator } from './comun'
import { cereDeschisa, gasesteLucrarea, inchideTot, lucrareDeCondus, oprestePontaje, ORE_MAX, pozeLucrare, sarcinileLucrarii, type Lucrare } from './lucrari'

const LIPSA = 'Sarcina nu există sau nu ai acces la ea.'
type RandSarcina = typeof sarcini.$inferSelect

/** Lucrarea se blochează întâi, apoi sarcina: aceeași ordine ca la programare. */
async function deLucrat(d: Db, u: Utilizator, id: string): Promise<{ s: RandSarcina; l: Lucrare; oameni: string[] }> {
  const [x] = esteUuid(id) ? await d.select({ lucrareId: sarcini.lucrareId }).from(sarcini).where(eq(sarcini.id, id)) : []
  if (!x) throw negasit(LIPSA)
  const l = await gasesteLucrarea(d, u, x.lucrareId, true)
  const [[s], cine] = await Promise.all([d.select().from(sarcini).where(eq(sarcini.id, id)), d.select({ id: sarciniOameni.utilizatorId }).from(sarciniOameni).where(eq(sarciniOameni.sarcinaId, id))])
  if (!s) throw negasit(LIPSA)
  const oameni = cine.map((o) => o.id)
  if (!poateLucra(u, { fel: s.fel, oameni }, l.responsabilId)) throw new Eroare('Sarcina este a altui coleg.', 'interzis')
  cereDeschisa(l)
  return { s, l, oameni }
}
const nuGata = (s: RandSarcina) => { if (s.stare === 'gata') throw new Eroare('Sarcina este deja gata.') }

/* ---------- Cronometrul ---------- */

/** Omul trece pe sarcina asta: cronometrul de la alta se oprește singur. */
export async function incepe(u: Utilizator, id: string) {
  await db.transaction(async (tx) => {
    await tx.select({ id: utilizatori.id }).from(utilizatori).where(eq(utilizatori.id, u.id)).for('update')
    const { s, l, oameni } = await deLucrat(tx, u, id)
    nuGata(s)
    const [deja] = await tx.select({ id: pontaje.id }).from(pontaje).where(and(eq(pontaje.utilizatorId, u.id), eq(pontaje.sarcinaId, id), isNull(pontaje.sfarsitLa), q`${pontaje.inceputLa} > now() - ${`${ORE_MAX} hours`}::interval`))
    if (deja) return
    await oprestePontaje(tx, eq(pontaje.utilizatorId, u.id))
    await tx.insert(pontaje).values({ sarcinaId: id, utilizatorId: u.id })
    if (!oameni.includes(u.id)) await tx.insert(sarciniOameni).values({ sarcinaId: id, utilizatorId: u.id }).onConflictDoNothing()
    if (s.stare === 'programata') {
      await tx.update(sarcini).set({ stare: 'inceputa' }).where(eq(sarcini.id, id))
      await noteaza(tx, u, 'lucrare', l.id, `A început „${s.nume}”.`)
    }
  })
}
export async function pauza(u: Utilizator, id: string) {
  if (!esteUuid(id)) throw negasit(LIPSA)
  await oprestePontaje(db, and(eq(pontaje.sarcinaId, id), eq(pontaje.utilizatorId, u.id)))
}

/* ---------- Piese, note, poze ---------- */

const corpulLucrarii = async (d: Db, l: Lucrare) => (await d.select({ corp: oferte.corp }).from(oferte).where(eq(oferte.id, l.ofertaCurentaId)))[0]!.corp

export async function bifeaza(u: Utilizator, id: string, cheie: string, da: boolean) {
  await db.transaction(async (tx) => {
    const { s, l } = await deLucrat(tx, u, id)
    nuGata(s)
    if (!cheiPiese(fisaDeLucru(await corpulLucrarii(tx, l))).includes(cheie)) throw new Eroare('Piesa nu mai este în comandă. Reîncarcă pagina.')
    await tx.update(sarcini).set({ bifate: da ? [...new Set([...s.bifate, cheie])] : s.bifate.filter((c) => c !== cheie) }).where(eq(sarcini.id, id))
  })
}

/** Poza se pune pe o sarcină sau direct pe lucrare. */
export async function adaugaPoza(u: Utilizator, unde: { lucrareId: string; sarcinaId: string | null }, pastreaza: () => Promise<string>, nota: string) {
  const l = await gasesteLucrarea(db, u, unde.lucrareId)
  if (unde.sarcinaId) {
    const [s] = esteUuid(unde.sarcinaId) ? await db.select({ id: sarcini.id }).from(sarcini).where(and(eq(sarcini.id, unde.sarcinaId), eq(sarcini.lucrareId, l.id))) : []
    if (!s) throw negasit(LIPSA)
  }
  const [n] = await db.select({ n: q<number>`count(*)::int` }).from(lucrariPoze).where(eq(lucrariPoze.lucrareId, l.id))
  if (n!.n >= 200) throw new Eroare('Lucrarea are deja 200 de poze.')
  await db.insert(lucrariPoze).values({ lucrareId: l.id, sarcinaId: unde.sarcinaId, imagine: await pastreaza(), nota: nota.trim().slice(0, 300), utilizatorId: u.id })
}
export async function stergePoza(u: Utilizator, pozaId: string) {
  const [p] = esteUuid(pozaId) ? await db.select().from(lucrariPoze).where(eq(lucrariPoze.id, pozaId)) : []
  if (!p) throw negasit('Poza nu există.')
  const l = await gasesteLucrarea(db, u, p.lucrareId)
  if (p.utilizatorId !== u.id && !conduceLucrarea(u, l.responsabilId)) throw new Eroare('Poza este a altui coleg.', 'interzis')
  await db.delete(lucrariPoze).where(eq(lucrariPoze.id, p.id))
}

/* ---------- Gata, predare ---------- */

export async function gata(u: Utilizator, id: string) {
  await db.transaction(async (tx) => {
    const { s, l } = await deLucrat(tx, u, id)
    nuGata(s)
    const pasi = await tx.select().from(sarcini).where(eq(sarcini.lucrareId, l.id)).orderBy(asc(sarcini.ordine))
    if (pasi[ancora(pasi)]!.id === id) throw new Eroare('Lucrarea se predă cu semnătura clientului.')
    await oprestePontaje(tx, eq(pontaje.sarcinaId, id))
    await tx.update(sarcini).set({ stare: 'gata', terminataLa: new Date(), terminataDe: u.id }).where(eq(sarcini.id, id))
    const chei = s.fel === 'atelier' ? cheiPiese(fisaDeLucru(await corpulLucrarii(tx, l))) : []
    const lipsa = chei.filter((c) => !s.bifate.includes(c)).length
    await noteaza(tx, u, 'lucrare', l.id, `A terminat „${s.nume}”${lipsa && lipsa < chei.length ? `, cu ${lipsa} ${lipsa === 1 ? 'piesă nebifată' : 'piese nebifate'}` : ''}.`)
  })
}
/** De exemplu după un act adițional care schimbă o piesă deja tăiată. */
export async function reia(u: Utilizator, id: string) {
  await db.transaction(async (tx) => {
    const [x] = esteUuid(id) ? await tx.select({ lucrareId: sarcini.lucrareId }).from(sarcini).where(eq(sarcini.id, id)) : []
    if (!x) throw negasit(LIPSA)
    const l = await lucrareDeCondus(tx, u, x.lucrareId)
    const [s] = await tx.update(sarcini).set({ stare: 'programata', terminataLa: null, terminataDe: null }).where(and(eq(sarcini.id, id), eq(sarcini.stare, 'gata'))).returning()
    if (!s) throw new Eroare('Sarcina nu este terminată.')
    await noteaza(tx, u, 'lucrare', l.id, `A reluat „${s.nume}”.`)
  })
}

export async function preda(u: Utilizator, id: string, d: { nume: string; semnatura: string | null; observatii: string; motivFaraSemnatura: string }) {
  const [nume, motiv, observatii] = [d.nume.trim().slice(0, 120), d.motivFaraSemnatura.trim().slice(0, 500), d.observatii.trim().slice(0, 2000)]
  if (d.semnatura) {
    if (!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(d.semnatura) || d.semnatura.length > 300_000) throw new Eroare('Semnătura nu s-a citit. Mai încearcă o dată.')
    if (!nume) throw new Eroare('Scrie numele celui care semnează.')
  } else if (!motiv) throw new Eroare('Fără semnătură, scrie de ce nu a semnat clientul.')
  await db.transaction(async (tx) => {
    const { s, l } = await deLucrat(tx, u, id)
    nuGata(s)
    const pasi = await tx.select().from(sarcini).where(eq(sarcini.lucrareId, l.id)).orderBy(asc(sarcini.ordine))
    if (pasi[ancora(pasi)]!.id !== id) throw new Eroare('Lucrarea se predă la ultimul montaj.')
    const [act] = await tx.select({ nr: oferte.actNr }).from(oferte).where(and(eq(oferte.actPentru, l.id), eq(oferte.stare, 'trimisa')))
    if (act) throw new Eroare(`Actul adițional ${act.nr} așteaptă semnătura clientului. Întâi se semnează sau se renunță la el.`)
    const [c] = await tx.select({ nume: clienti.nume }).from(clienti).where(eq(clienti.id, l.clientId))
    const acum = new Date()
    const procesVerbal: ProcesVerbal = {
      lucrare: l.numar, titlu: l.titlu, client: c!.nume, adresa: l.adresa, continut: fisaDeLucru(await corpulLucrarii(tx, l)), observatii, nume: d.semnatura ? nume : '', semnatura: d.semnatura, motivFaraSemnatura: d.semnatura ? '' : motiv, la: acum.toISOString(), predatDe: u.nume,
    }
    await tx.update(sarcini).set({ stare: 'gata', terminataLa: acum, terminataDe: u.id }).where(and(eq(sarcini.lucrareId, l.id), ne(sarcini.stare, 'gata')))
    await tx.update(sarcini).set({ procesVerbal }).where(eq(sarcini.id, id))
    await inchideTot(tx, u, l, 'terminata')
    await noteaza(tx, u, 'lucrare', l.id, d.semnatura ? `A predat lucrarea. A semnat ${nume}.` : `A predat lucrarea fără semnătură: ${motiv}`)
  })
}

/* ---------- Fișa de pe telefon ---------- */

export async function fisaSarcinii(u: Utilizator, id: string) {
  const [x] = esteUuid(id) ? await db.select({ lucrareId: sarcini.lucrareId }).from(sarcini).where(eq(sarcini.id, id)) : []
  if (!x) throw negasit(LIPSA)
  const l = await gasesteLucrarea(db, u, x.lucrareId)
  const [[c], [resp], pasi, poze, corp] = await Promise.all([
    db.select({ nume: clienti.nume }).from(clienti).where(eq(clienti.id, l.clientId)), db.select({ nume: utilizatori.nume, telefon: utilizatori.telefon }).from(utilizatori).where(eq(utilizatori.id, l.responsabilId)),
    sarcinileLucrarii(db, l.id), pozeLucrare(db, l.id), corpulLucrarii(db, l),
  ])
  const s = pasi.find((p) => p.id === id)!
  const fisa = fisaDeLucru(corp)
  return {
    sarcina: s, poze, fisa, chei: cheiPiese(fisa), client: c!.nume, responsabil: resp!,
    lucrare: { id: l.id, numar: l.numar, titlu: l.titlu, stare: l.stare, adresa: l.adresa, contact: l.contact, telefon: l.telefon, note: l.note, loc: l.loc, ofertaId: l.ofertaId },
    predare: pasi[ancora(pasi)]!.id === id, neterminate: pasi.filter((p) => p.id !== id && p.stare !== 'gata' && p.ordine < s.ordine).map((p) => p.nume),
    poate: l.stare === 'deschisa' && poateLucra(u, { fel: s.fel, oameni: s.oameni.map((o) => o.id) }, l.responsabilId), conduce: conduceLucrarea(u, l.responsabilId),
  }
}
export type FisaSarcinii = Awaited<ReturnType<typeof fisaSarcinii>>

/** Secundele lucrate, pe om. Cronometrul pornit se numără până acum, dar nu peste limită. */
export const orePeOm = (p: { cineId: string; cine: string; inceputLa: Date; sfarsitLa: Date | null }[], acum = new Date()) =>
  [...Map.groupBy(p, (x) => x.cineId).values()].map((x) => ({
    cine: x[0]!.cine, deschis: x.some((y) => !y.sfarsitLa && acum.getTime() - y.inceputLa.getTime() < ORE_MAX * 3_600_000),
    secunde: x.reduce((a, y) => a + Math.min(ORE_MAX * 3600, Math.max(0, Math.floor(((y.sfarsitLa ?? acum).getTime() - y.inceputLa.getTime()) / 1000))), 0),
  }))

/* ---------- Ziua fiecăruia ---------- */

export type SarcinaMea = Awaited<ReturnType<typeof sarcinileMele>>[number]
/** Ce are omul de făcut: sarcinile lui și cele din treaba lui pe care nu e trecut încă nimeni. */
export async function sarcinileMele(u: Utilizator, panaLa = adaugaZile(azi(), 7)) {
  const r = await db.select({
    id: sarcini.id, nume: sarcini.nume, fel: sarcini.fel, stare: sarcini.stare, dela: sarcini.dela, panaLa: sarcini.panaLa, ora: sarcini.ora, oraPana: sarcini.oraPana, mp: sarcini.mp, utilaj: utilaje.nume, confirmare: sarcini.confirmare,
    numar: lucrari.numar, lucrareId: lucrari.id, titlu: oferte.titlu, client: clienti.nume, adresa: lucrari.adresa, loc: lucrari.loc, depozitId: lucrari.depozitId, responsabilId: oferte.responsabilId,
    oameni: q<string[]>`coalesce((select array_agg(so.utilizator_id::text) from sarcini_oameni so where so.sarcina_id = ${sarcini.id}), '{}')`,
    lucreaza: q<boolean>`exists (select 1 from pontaje p where p.sarcina_id = ${sarcini.id} and p.utilizator_id = ${u.id} and p.sfarsit_la is null)`,
  }).from(sarcini).innerJoin(lucrari, eq(lucrari.id, sarcini.lucrareId)).innerJoin(oferte, eq(oferte.id, lucrari.ofertaId)).innerJoin(clienti, eq(clienti.id, oferte.clientId)).leftJoin(utilaje, eq(utilaje.id, sarcini.utilajId))
    .where(and(eq(lucrari.stare, 'deschisa'), ne(sarcini.stare, 'gata'), lte(sarcini.dela, panaLa))).orderBy(asc(sarcini.dela), asc(sarcini.ora), asc(lucrari.numar))
  // Cine conduce lucrări nu este trecut automat pe toate sarcinile libere din firmă.
  const doarAle = !['atelier', 'montator'].includes(u.rol)
  return r.filter((s) => s.oameni.includes(u.id) || (!doarAle && !s.oameni.length && poateLucra(u, s, ''))).map(({ responsabilId: _, oameni, ...s }) => ({ ...s, aMea: oameni.includes(u.id) }))
}

/** Opririle zilei pentru un om, în cea mai scurtă ordine dus-întors. */
export async function traseu(u: Utilizator, zi: string, omId = u.id) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(zi) || !esteUuid(omId)) throw negasit('Ziua nu există.')
  if (omId !== u.id) cere(u, 'planificare')
  const r = await db.select({ id: sarcini.id, nume: sarcini.nume, fel: sarcini.fel, stare: sarcini.stare, ora: sarcini.ora, oraPana: sarcini.oraPana, titlu: oferte.titlu, client: clienti.nume, contact: lucrari.contact, telefon: lucrari.telefon, adresa: lucrari.adresa, loc: lucrari.loc, depozitId: lucrari.depozitId, confirmare: sarcini.confirmare })
    .from(sarcini).innerJoin(sarciniOameni, and(eq(sarciniOameni.sarcinaId, sarcini.id), eq(sarciniOameni.utilizatorId, omId))).innerJoin(lucrari, eq(lucrari.id, sarcini.lucrareId)).innerJoin(oferte, eq(oferte.id, lucrari.ofertaId)).innerJoin(clienti, eq(clienti.id, oferte.clientId))
    .where(and(ne(lucrari.stare, 'anulata'), inArray(sarcini.fel, ['masurare', 'montaj']), lte(sarcini.dela, zi), gte(sarcini.panaLa, zi)))
  const [om] = await db.select({ nume: utilizatori.nume, depozitId: utilizatori.depozitId }).from(utilizatori).where(eq(utilizatori.id, omId))
  const sedii = await db.select().from(depozite).where(eq(depozite.activ, true)).orderBy(asc(depozite.nume))
  const plecare = sedii.find((d) => d.id === (om?.depozitId ?? r[0]?.depozitId)) ?? sedii.find((d) => d.loc) ?? null
  const opriri = ordineTraseu(plecare?.loc ?? null, r)
  let acolo = plecare?.loc ?? null
  const cuDrum = opriri.map((o) => {
    const metri = acolo && o.loc ? distanta(acolo, o.loc) : null
    if (o.loc) acolo = o.loc
    return { ...o, metri }
  })
  return { om: om?.nume ?? '', plecare: plecare ? { nume: plecare.nume, loc: plecare.loc } : null, opriri: cuDrum, harta: linkTraseu(plecare?.loc ?? null, opriri.filter((o) => o.stare !== 'gata')) }
}

/* ---------- Linkul clientului ---------- */

async function dupaCheie(d: Db, cheie: string, blocheaza = false) {
  const c = d.select({ l: lucrari }).from(lucrari).where(eq(lucrari.cheie, cheie))
  const [r] = /^[\w-]{20,64}$/.test(cheie) ? await (blocheaza ? c.for('update') : c) : []
  if (!r) throw negasit('Lucrarea nu există.')
  return r.l
}
export async function vizitaPublica(cheie: string) {
  const l = await dupaCheie(db, cheie)
  const [[o], vizite] = await Promise.all([
    db.select({ titlu: oferte.titlu, client: clienti.nume, agent: utilizatori.nume, telefon: utilizatori.telefon }).from(oferte).innerJoin(clienti, eq(clienti.id, oferte.clientId)).innerJoin(utilizatori, eq(utilizatori.id, oferte.responsabilId)).where(eq(oferte.id, l.ofertaId)),
    db.select({ id: sarcini.id, nume: sarcini.nume, fel: sarcini.fel, stare: sarcini.stare, dela: sarcini.dela, panaLa: sarcini.panaLa, ora: sarcini.ora, oraPana: sarcini.oraPana, confirmare: sarcini.confirmare, mesaj: sarcini.confirmareMesaj, predata: q<boolean>`${sarcini.procesVerbal} is not null` })
      .from(sarcini).where(and(eq(sarcini.lucrareId, l.id), inArray(sarcini.fel, ['masurare', 'montaj']))).orderBy(asc(sarcini.ordine)),
  ])
  return { numar: l.numar, stare: l.stare, adresa: l.adresa, ...o!, vizite, urmatoarea: l.stare === 'deschisa' ? vizite.find((v) => v.stare === 'programata') ?? null : null }
}
export async function raspundeVizitei(cheie: string, sarcinaId: string, vazuta: { dela: string; ora: string }, raspuns: 'confirmata' | 'alta_zi', mesaj: string) {
  const m = mesaj.trim().slice(0, 500)
  if (raspuns !== 'confirmata' && raspuns !== 'alta_zi') throw new Eroare('Alegeți un răspuns.')
  if (raspuns === 'alta_zi' && !m) throw new Eroare('Scrieți-ne când v-ar fi bine.')
  await db.transaction(async (tx) => {
    const l = await dupaCheie(tx, cheie, true)
    const [s] = esteUuid(sarcinaId) ? await tx.select().from(sarcini).where(and(eq(sarcini.id, sarcinaId), eq(sarcini.lucrareId, l.id))) : []
    if (!s || l.stare !== 'deschisa' || s.stare !== 'programata') throw new Eroare('Vizita nu mai așteaptă un răspuns.')
    // Clientul confirmă ziua pe care a văzut-o, nu una schimbată între timp.
    if (s.dela !== vazuta.dela || s.ora !== vazuta.ora) throw new Eroare('Ziua vizitei s-a schimbat între timp. Reîncărcați pagina.')
    await tx.update(sarcini).set({ confirmare: raspuns, confirmareMesaj: m }).where(eq(sarcini.id, s.id))
    await noteaza(tx, null, 'lucrare', l.id, raspuns === 'confirmata' ? `Clientul a confirmat „${s.nume}” pentru ${formatZi(s.dela)}.` : `Clientul cere altă zi pentru „${s.nume}”: ${m}`)
  })
}
export async function procesulVerbal(unde: { cheie: string } | { u: Utilizator; lucrareId: string }): Promise<ProcesVerbal> {
  const l = 'cheie' in unde ? await dupaCheie(db, unde.cheie) : await gasesteLucrarea(db, unde.u, unde.lucrareId)
  const [s] = await db.select({ pv: sarcini.procesVerbal }).from(sarcini).where(and(eq(sarcini.lucrareId, l.id), q`${sarcini.procesVerbal} is not null`)).orderBy(desc(sarcini.ordine)).limit(1)
  if (!s?.pv) throw negasit('Procesul-verbal nu există încă.')
  return s.pv
}

/** Ce trebuie mișcat de cine conduce: clienți care cer altă zi, sarcini întârziate, lucrări neprogramate. */
export async function deRezolvat(u: Utilizator) {
  const r = await db.select({ id: sarcini.id, lucrareId: lucrari.id, numar: lucrari.numar, titlu: oferte.titlu, client: clienti.nume, nume: sarcini.nume, dela: sarcini.dela, panaLa: sarcini.panaLa, stare: sarcini.stare, confirmare: sarcini.confirmare, mesaj: sarcini.confirmareMesaj, responsabilId: oferte.responsabilId })
    .from(sarcini).innerJoin(lucrari, eq(lucrari.id, sarcini.lucrareId)).innerJoin(oferte, eq(oferte.id, lucrari.ofertaId)).innerJoin(clienti, eq(clienti.id, oferte.clientId))
    .where(and(eq(lucrari.stare, 'deschisa'), ne(sarcini.stare, 'gata'), q`(${sarcini.confirmare} = 'alta_zi' or ${sarcini.panaLa} < ${azi()})`)).orderBy(asc(sarcini.dela))
  return r.filter((x) => conduceLucrarea(u, x.responsabilId)).map(({ responsabilId: _, ...x }) => x)
}
