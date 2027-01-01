import { randomBytes } from 'node:crypto'
import { and, desc, eq, gt, inArray } from 'drizzle-orm'
import {
  cereri, clienti, db, niveluri, oferte, oferteVersiuni, preturi, preturiClient, produse, setari, utilizatori, variante,
  type Db,
} from '@/db'
import { adaugaZile, azi } from '@/lib/data'
import { poate } from '@/lib/drepturi'
import { convertesteBani, rotunjesteImpartire as impart, type Moneda } from '@/lib/numere'
import { calculeazaLinie, calculeazaOferta, mlMuchii, reducereEfectivaBp, seAduna } from '@/lib/oferta/calcul'
import { diferente } from '@/lib/oferta/diferente'
import { faraCosturi, type DocumentOferta } from '@/lib/oferta/document'
import { CorpOferta, type Linie, type Unitate } from '@/lib/oferta/tipuri'
import { rezolvaPret, type SursaPret } from '@/lib/pret'
import { facturaSagaXml, type FacturaSaga } from '@/lib/saga/xml'
import { comandaInVigoare, reducereSemnata } from './acte'
import { cere, Eroare, esteUuid, negasit, noteaza, numarUrmator, numeVarianta, type Utilizator } from './comun'
import { dupaAcceptare } from './lucrari'
import { rezervariDupaDecizie, stocLiber } from './stoc'

type RandOferta = typeof oferte.$inferSelect
const LIPSA = 'Oferta nu există sau nu ai acces la ea.'

async function gaseste(d: Db, u: Utilizator, id: string, blocheaza = false): Promise<RandOferta> {
  if (!esteUuid(id)) throw negasit(LIPSA)
  const q = d.select().from(oferte).where(eq(oferte.id, id))
  const [o] = await (blocheaza ? q.for('update') : q)
  if (!o || (o.responsabilId !== u.id && !poate(u.rol, 'toate_ofertele'))) throw negasit(LIPSA)
  return o
}

const vedeCosturi = (u: Utilizator) => poate(u.rol, 'costuri')
const totaluri = (o: Pick<RandOferta, 'discountBp' | 'cotaTvaBp' | 'preturiCuTva'>, corp: CorpOferta) => {
  const t = calculeazaOferta(corp, o)
  return { faraTvaBani: t.faraTvaBani, totalBani: t.totalBani }
}

/* ---------- Catalogul văzut prin prețurile clientului ---------- */

export type ArticolOferta = {
  variantaId: string; nume: string; categorie: string; fel: string; unitate: Unitate; imagine: string
  /** Cât e liber în stoc, în sutimi de mp; null la ce nu se ține pe plăci. */
  liber: number | null
  codSaga: string; pretBani: number | null; sursa: SursaPret | null; costBani: number | null
}
type Conditii = Pick<RandOferta, 'clientId' | 'moneda' | 'curs' | 'preturiCuTva' | 'cotaTvaBp'>

export { numeVarianta }

async function articole(d: Db, c: Conditii, toate = false): Promise<Map<string, ArticolOferta>> {
  const [randuri, liste, speciale, nivele, [client]] = await Promise.all([
    d.select({ v: variante, p: produse }).from(variante).innerJoin(produse, eq(produse.id, variante.produsId))
      .where(toate ? undefined : and(eq(variante.activ, true), eq(produse.activ, true))).orderBy(produse.categorie, produse.nume, variante.grosimeMm),
    d.select().from(preturi),
    d.select().from(preturiClient).where(eq(preturiClient.clientId, c.clientId)),
    d.select().from(niveluri),
    d.select({ nivelId: clienti.nivelId }).from(clienti).where(eq(clienti.id, c.clientId)),
  ])
  const peVarianta = Map.groupBy(liste, (p) => p.variantaId)
  const special = new Map(speciale.map((p) => [p.variantaId, p]))
  const nivelImplicitId = nivele.find((n) => n.implicit)?.id ?? ''
  const zi = azi()
  return new Map(randuri.map(({ v, p }) => {
    const pret = rezolvaPret({
      varianta: v, preturi: peVarianta.get(v.id) ?? [], special: special.get(v.id) ?? null,
      nivelId: client?.nivelId ?? nivelImplicitId, nivelImplicitId, azi: zi, ...c,
    })
    return [v.id, {
      variantaId: v.id, nume: numeVarianta(p.nume, v), categorie: p.categorie, fel: p.fel, unitate: p.unitate, imagine: p.imagine, liber: null,
      codSaga: v.codSaga, pretBani: pret?.bani ?? null, sursa: pret?.sursa ?? null,
      costBani: v.costBani === null ? null : convertesteBani(v.costBani, v.costMoneda, c.moneda, c.curs),
    }]
  }))
}

export async function catalogOferta(u: Utilizator, id: string): Promise<ArticolOferta[]> {
  const [articolele, liber] = await Promise.all([gaseste(db, u, id).then((o) => articole(db, o)), stocLiber()])
  return [...articolele.values()].map((a) => ({ ...a, liber: a.fel === 'material' ? liber.get(a.variantaId)?.mp ?? 0 : null, costBani: vedeCosturi(u) ? a.costBani : null }))
}

/* ---------- Creare, citire, salvare ---------- */

export async function creeazaOferta(u: Utilizator, date: { clientId: string; titlu: string; cerereId?: string }): Promise<string> {
  cere(u, 'vanzari')
  return db.transaction(async (tx) => {
    const [s] = await tx.select().from(setari)
    if (!s) throw new Error('Lipsesc setările firmei.')
    const zi = azi()
    const an = zi.slice(0, 4)
    const numar = `OF-${an}-${String(await numarUrmator(tx, `OF-${an}`)).padStart(4, '0')}`
    const [o] = await tx.insert(oferte).values({
      numar, titlu: date.titlu.trim() || 'Ofertă nouă', clientId: date.clientId, cerereId: date.cerereId, responsabilId: u.id,
      curs: s.curs, cotaTvaBp: s.cotaTvaBp, valabilaPana: adaugaZile(zi, s.valabilitateZile), note: s.note,
      corp: { pachete: [] }, cheie: randomBytes(24).toString('base64url'),
    }).returning({ id: oferte.id })
    await noteaza(tx, u, 'oferta', o!.id, 'A creat oferta.')
    return o!.id
  })
}

export async function incarcaOferta(u: Utilizator, id: string) {
  const o = await gaseste(db, u, id)
  return { ...o, corp: vedeCosturi(u) ? o.corp : faraCosturi(o.corp, true) }
}

/** Costul și prețul de listă vin din catalog; ce trimite browserul pentru ele nu contează. */
function fixeazaReferinte(u: Utilizator, nou: CorpOferta, vechi: CorpOferta, catalog: Map<string, ArticolOferta>): CorpOferta {
  const inainte = new Map<string, Linie>(vechi.pachete.flatMap((p) => p.linii.map((l) => [l.id, l] as const)))
  type Ref = { variantaId: string | null; costBani: number | null; pretListaBani: number | null }
  const referinta = <T extends Ref>(acum: T, atunci: Ref | null | undefined): T => {
    if (acum.variantaId) {
      if (atunci?.variantaId === acum.variantaId) return { ...acum, costBani: atunci.costBani, pretListaBani: atunci.pretListaBani }
      const a = catalog.get(acum.variantaId)
      if (!a) throw new Eroare('Un material din ofertă nu mai există în catalog. Alege altul.')
      return { ...acum, costBani: a.costBani, pretListaBani: a.pretBani }
    }
    return { ...acum, pretListaBani: null, costBani: vedeCosturi(u) ? acum.costBani : (atunci?.variantaId === null ? atunci.costBani : null) }
  }
  return {
    pachete: nou.pachete.map((p) => ({
      ...p,
      linii: p.linii.map((l) => {
        const v = inainte.get(l.id)
        return { ...referinta(l, v), muchie: l.muchie && referinta(l.muchie, v?.muchie) }
      }),
    })),
  }
}

const poateEdita = (u: Utilizator, o: RandOferta) => o.stare === 'ciorna' || (o.stare === 'aprobare' && poate(u.rol, 'aproba_discount'))
function cereEditabila(u: Utilizator, o: RandOferta, rev: number) {
  if (!poateEdita(u, o)) throw new Eroare('Oferta este blocată. Apasă „Revizuiește” ca să o modifici.')
  if (o.rev !== rev) throw new Eroare('Oferta a fost modificată între timp de altcineva. Reîncarcă pagina ca să vezi ultima variantă.')
}

/** Reducerea pe care omul o poate da fără aprobare; null când le poate aproba singur. */
export async function limitaReducere(u: Utilizator, o: { actPentru: string | null }): Promise<number | null> {
  if (poate(u.rol, 'aproba_discount')) return null
  return o.actPentru ? Math.max(u.discountMaxBp, reducereSemnata((await comandaInVigoare(db, o.actPentru)).o)) : u.discountMaxBp
}

export type AntetOferta = { titlu: string; santier: string; note: string; valabilaPana: string; discountBp: number }

export async function salveazaOferta(u: Utilizator, id: string, rev: number, date: AntetOferta & { corp: unknown }) {
  const corp = CorpOferta.safeParse(date.corp)
  if (!corp.success) throw new Eroare(corp.error.issues.find((i) => i.code === 'custom')?.message ?? 'Oferta conține o valoare nepermisă.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date.valabilaPana)) throw new Eroare('Alege data până la care e valabilă oferta.')
  if (!Number.isInteger(date.discountBp) || date.discountBp < 0 || date.discountBp > 10_000) throw new Eroare('Discountul trebuie să fie între 0 și 100%.')
  return db.transaction(async (tx) => {
    const o = await gaseste(tx, u, id, true)
    cereEditabila(u, o, rev)
    const fix = fixeazaReferinte(u, corp.data, o.corp, await articole(tx, o, true))
    const valori = {
      titlu: date.titlu.trim().slice(0, 200) || o.titlu, santier: date.santier.trim().slice(0, 200), note: date.note.slice(0, 4000),
      valabilaPana: date.valabilaPana, discountBp: date.discountBp, corp: fix, rev: o.rev + 1, actualizataLa: new Date(),
    }
    await tx.update(oferte).set({ ...valori, ...totaluri({ ...o, ...valori }, fix) }).where(eq(oferte.id, id))
    return { rev: valori.rev, corp: vedeCosturi(u) ? fix : faraCosturi(fix, true) }
  })
}

/** Schimbă moneda, cursul sau TVA și reface prețurile, păstrând reducerile făcute de mână. */
export async function schimbaConditii(
  u: Utilizator, id: string, rev: number,
  c: { moneda: Moneda; curs: number; preturiCuTva: boolean; cotaTvaBp: number; clientId?: string },
) {
  if (!Number.isInteger(c.curs) || c.curs < 10_000 || c.curs > 200_000) throw new Eroare('Cursul trebuie să fie între 1 și 20 lei pentru un euro.')
  if (!Number.isInteger(c.cotaTvaBp) || c.cotaTvaBp < 0 || c.cotaTvaBp > 5000) throw new Eroare('Cota de TVA nu este corectă.')
  await db.transaction(async (tx) => {
    const o = await gaseste(tx, u, id, true)
    cereEditabila(u, o, rev)
    if (o.actPentru) throw new Eroare('Clientul, moneda, cursul și TVA rămân cele din comanda semnată.')
    const noi = { ...o, ...c, clientId: c.clientId ?? o.clientId }
    const catalog = await articole(tx, noi, true)
    const converteste = (bani: number, cuTva: boolean) => {
      let b = convertesteBani(bani, o.moneda, noi.moneda, noi.curs)
      if (cuTva && o.preturiCuTva) b = impart(b, 10_000, 10_000 + o.cotaTvaBp)
      if (cuTva && noi.preturiCuTva) b = impart(b, 10_000 + noi.cotaTvaBp, 10_000)
      return b
    }
    type Pret = { variantaId: string | null; pretBani: number; pretListaBani: number | null; costBani: number | null }
    const reface = <T extends Pret>(l: T): T => {
      const a = l.variantaId ? catalog.get(l.variantaId) : undefined
      const lista = a?.pretBani ?? (l.pretListaBani === null ? null : converteste(l.pretListaBani, true))
      const pretBani = lista !== null && l.pretListaBani ? impart(l.pretBani, lista, l.pretListaBani) : converteste(l.pretBani, true)
      return { ...l, pretBani, pretListaBani: lista, costBani: a ? a.costBani : l.costBani === null ? null : converteste(l.costBani, false) }
    }
    const corp: CorpOferta = {
      pachete: o.corp.pachete.map((p) => ({ ...p, linii: p.linii.map((l) => ({ ...reface(l), muchie: l.muchie && reface(l.muchie) })) })),
    }
    await tx.update(oferte).set({
      moneda: noi.moneda, curs: noi.curs, preturiCuTva: noi.preturiCuTva, cotaTvaBp: noi.cotaTvaBp, clientId: noi.clientId,
      corp, rev: o.rev + 1, actualizataLa: new Date(), ...totaluri(noi, corp),
    }).where(eq(oferte.id, id))
    await noteaza(tx, u, 'oferta', id, 'A schimbat condițiile de preț (client, monedă, curs sau TVA).')
  })
}

/* ---------- Document, trimitere, decizie ---------- */

const varianteDin = (corp: CorpOferta) =>
  [...new Set(corp.pachete.flatMap((p) => p.linii.flatMap((l) => [l.variantaId, l.muchie?.variantaId])).filter((x): x is string => !!x))]

async function construiesteDocument(d: Db, o: RandOferta): Promise<DocumentOferta> {
  const ids = varianteDin(o.corp)
  const comanda = o.actPentru ? (await comandaInVigoare(d, o.actPentru)).o : null
  const [[s], [c], [a], poze] = await Promise.all([
    d.select().from(setari), d.select().from(clienti).where(eq(clienti.id, o.clientId)),
    d.select().from(utilizatori).where(eq(utilizatori.id, o.responsabilId)),
    ids.length ? d.select({ id: variante.id, url: produse.imagine }).from(variante).innerJoin(produse, eq(produse.id, variante.produsId)).where(inArray(variante.id, ids)) : [],
  ])
  return {
    firma: { nume: s!.firma, cif: s!.cif, regCom: s!.regCom, adresa: s!.adresa, telefon: s!.telefon, email: s!.email, banca: s!.banca, iban: s!.iban },
    client: {
      nume: c!.nume, cif: c!.cif, regCom: c!.regCom, contact: c!.contact, telefon: c!.telefon, email: c!.email,
      adresa: [c!.adresa, c!.localitate, c!.judet].filter(Boolean).join(', '),
    },
    agent: { nume: a!.nume, telefon: a!.telefon, email: a!.email },
    numar: o.numar, versiune: o.versiune, titlu: o.titlu, santier: o.santier, data: azi(), valabilaPana: o.valabilaPana,
    moneda: o.moneda, curs: o.curs, cotaTvaBp: o.cotaTvaBp, preturiCuTva: o.preturiCuTva, discountBp: o.discountBp, note: o.note,
    corp: faraCosturi(o.corp), poze: Object.fromEntries(poze.filter((p) => p.url).map((p) => [p.id, p.url])),
    ...(comanda ? { act: { nr: o.actNr!, comanda: comanda.numar, inainte: faraCosturi(comanda.corp), discountInainteBp: comanda.discountBp } } : {}),
  }
}

/** Ciorna se citește pe loc; o versiune trimisă vine exact cum a plecat. */
export async function documentIntern(u: Utilizator, id: string, versiune?: number): Promise<{ document: DocumentOferta; semnatura: Semnatura | null; proba?: boolean }> {
  const o = await gaseste(db, u, id)
  const nr = versiune ?? (o.stare === 'ciorna' || o.stare === 'aprobare' ? null : o.versiune)
  if (nr === null) return { document: await construiesteDocument(db, o), semnatura: null, proba: true }
  const [v] = await db.select().from(oferteVersiuni).where(and(eq(oferteVersiuni.ofertaId, id), eq(oferteVersiuni.versiune, nr)))
  if (!v) throw negasit('Versiunea cerută nu există.')
  return { document: v.document, semnatura: semnaturaDin(v) }
}

export type Semnatura = { nume: string; la: string; imagine: string }
const semnaturaDin = (v: typeof oferteVersiuni.$inferSelect): Semnatura | null =>
  v.semnatDe && v.semnatLa && v.semnatura ? { nume: v.semnatDe, la: v.semnatLa.toISOString(), imagine: v.semnatura } : null

export async function trimiteOferta(u: Utilizator, id: string): Promise<'trimisa' | 'aprobare'> {
  return db.transaction(async (tx) => {
    const o = await gaseste(tx, u, id, true)
    const aproba = poate(u.rol, 'aproba_discount')
    if (o.stare === 'aprobare' && !aproba) throw new Eroare('Oferta așteaptă deja aprobarea unui manager.')
    if (o.stare !== 'ciorna' && o.stare !== 'aprobare') throw new Eroare('Oferta a fost deja trimisă.')
    const linii = o.corp.pachete.flatMap((p) => p.linii)
    if (!linii.length) throw new Eroare('Oferta nu are nicio linie. Adaugă măcar un material sau un serviciu.')
    if (linii.some((l) => !l.descriere.trim())) throw new Eroare('O linie nu are descriere. Completeaz-o înainte de trimitere.')
    const faraFinisaj = linii.find((l) => l.fel === 'piese' && !l.muchie && mlMuchii(l) > 0)
    if (faraFinisaj) throw new Eroare(`La „${faraFinisaj.descriere}” ai muchii marcate fără finisaj. Alege finisajul sau scoate marcajul.`)
    if (o.valabilaPana < azi()) throw new Eroare('Data de valabilitate a trecut. Alege una nouă.')
    const comanda = o.actPentru ? await comandaInVigoare(tx, o.actPentru) : null
    if (comanda && comanda.stare !== 'deschisa') throw new Eroare(`Lucrarea ${comanda.numar} este deja încheiată.`)
    if (comanda && comanda.o.discountBp === o.discountBp && !diferente(comanda.o.corp, o.corp).length) throw new Eroare('Actul nu schimbă nimic față de comandă.')
    if (!aproba && reducereEfectivaBp(o.corp, o.discountBp) > Math.max(u.discountMaxBp, comanda ? reducereSemnata(comanda.o) : 0)) {
      await tx.update(oferte).set({ stare: 'aprobare', rev: o.rev + 1 }).where(eq(oferte.id, id))
      await noteaza(tx, u, 'oferta', id, 'A cerut aprobare pentru reducere.')
      return 'aprobare'
    }
    await tx.insert(oferteVersiuni).values({ ofertaId: id, versiune: o.versiune, document: await construiesteDocument(tx, o), trimisaDe: u.id })
    await tx.update(oferte).set({ stare: 'trimisa', trimisaLa: new Date(), decisaLa: null, motivRefuz: '', rev: o.rev + 1 }).where(eq(oferte.id, id))
    if (o.cerereId) await tx.update(cereri).set({ stare: 'ofertata' }).where(eq(cereri.id, o.cerereId))
    await noteaza(tx, u, 'oferta', id, o.stare === 'aprobare' ? `A aprobat reducerea și a trimis versiunea ${o.versiune}.` : `A trimis versiunea ${o.versiune}.`)
    return 'trimisa'
  })
}

async function treci(u: Utilizator, id: string, din: RandOferta['stare'][], set: Partial<typeof oferte.$inferInsert> | ((o: RandOferta) => Partial<typeof oferte.$inferInsert>), mesaj: string, refuz: string) {
  await db.transaction(async (tx) => {
    const o = await gaseste(tx, u, id, true)
    if (!din.includes(o.stare)) throw new Eroare(refuz)
    const nou = typeof set === 'function' ? set(o) : set
    await tx.update(oferte).set({ ...nou, rev: o.rev + 1, actualizataLa: new Date() }).where(eq(oferte.id, id))
    await noteaza(tx, u, 'oferta', id, mesaj)
    if (nou.stare === 'acceptata') await dupaAcceptare(tx, u, o, o.corp)
    else if (o.stare === 'trimisa' && nou.stare === 'refuzata') {
      if (o.actPentru) await noteaza(tx, u, 'lucrare', o.actPentru, `Clientul a refuzat actul adițional ${o.actNr}. Comanda rămâne cum era.`)
      else await rezervariDupaDecizie(tx, u, id, null)
    }
    else if (o.actPentru) {
      const comanda = await comandaInVigoare(tx, o.actPentru)
      const [alt] = await tx.select({ id: oferte.id }).from(oferte).where(and(eq(oferte.actPentru, o.actPentru), gt(oferte.actNr, o.actNr!))).limit(1)
      if (comanda.stare !== 'deschisa' || alt) throw new Eroare('Actul nu se mai poate relua. Deschide unul nou din lucrare.')
    }
  })
}

export const revizuiesteOferta = (u: Utilizator, id: string) =>
  treci(u, id, ['trimisa', 'refuzata'], (o) => ({
    stare: 'ciorna', versiune: o.versiune + 1, decisaLa: null, motivRefuz: '', valabilaPana: o.valabilaPana < azi() ? adaugaZile(azi(), 7) : o.valabilaPana,
  }), 'A deschis o versiune nouă.', 'Doar o ofertă trimisă sau refuzată poate fi revizuită.')

export const refuzaOferta = (u: Utilizator, id: string, motiv: string) => {
  if (!motiv.trim()) throw new Eroare('Scrie pe scurt de ce a fost refuzată.')
  return treci(u, id, ['trimisa'], { stare: 'refuzata', motivRefuz: motiv.trim().slice(0, 500), decisaLa: new Date() },
    `A marcat oferta ca refuzată: ${motiv.trim()}`, 'Doar o ofertă trimisă poate fi refuzată.')
}

export const acceptaOferta = (u: Utilizator, id: string) =>
  treci(u, id, ['trimisa'], { stare: 'acceptata', decisaLa: new Date() }, 'A marcat oferta ca acceptată, fără semnătură online.', 'Doar o ofertă trimisă poate fi acceptată.')

/* ---------- Pagina clientului ---------- */

export async function documentPublic(cheie: string) {
  const [o] = await db.select().from(oferte).where(eq(oferte.cheie, cheie))
  const [v] = o ? await db.select().from(oferteVersiuni).where(eq(oferteVersiuni.ofertaId, o.id)).orderBy(desc(oferteVersiuni.versiune)).limit(1) : []
  if (!o || !v) throw negasit('Oferta nu există.')
  const stare: 'deschisa' | 'expirata' | 'revizuire' | 'acceptata' | 'refuzata' =
    o.stare === 'acceptata' || o.stare === 'refuzata' ? o.stare
      : o.stare !== 'trimisa' || v.versiune !== o.versiune ? 'revizuire'
        : o.valabilaPana < azi() ? 'expirata' : 'deschisa'
  return { document: v.document, stare, semnatura: semnaturaDin(v) }
}

export async function semneazaOferta(cheie: string, versiune: number, date: { nume: string; semnatura: string; alegeri: Record<string, string> }) {
  const nume = date.nume.trim().slice(0, 120)
  if (!nume) throw new Eroare('Scrie numele celui care semnează.')
  if (!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(date.semnatura) || date.semnatura.length > 300_000) throw new Eroare('Semnează în chenar înainte de a trimite.')
  await db.transaction(async (tx) => {
    const [o] = await tx.select().from(oferte).where(eq(oferte.cheie, cheie)).for('update')
    if (!o) throw negasit('Oferta nu există.')
    if (o.stare === 'acceptata') throw new Eroare('Documentul a fost deja semnat.')
    if (o.stare !== 'trimisa' || o.versiune !== versiune) throw new Eroare('Oferta se actualizează. Vei primi o versiune nouă.')
    if (o.valabilaPana < azi()) throw new Eroare('Oferta a expirat. Cere una actualizată.')
    const alege = (corp: CorpOferta): CorpOferta => ({
      pachete: corp.pachete.map((p) => {
        const ales = p.alegere ? date.alegeri[p.alegere] : undefined
        return ales && corp.pachete.some((x) => x.id === ales && x.alegere === p.alegere) ? { ...p, selectat: p.id === ales } : p
      }),
    })
    const corp = alege(o.corp)
    const [v] = await tx.select().from(oferteVersiuni).where(and(eq(oferteVersiuni.ofertaId, o.id), eq(oferteVersiuni.versiune, versiune)))
    const acum = new Date()
    await tx.update(oferteVersiuni).set({ semnatDe: nume, semnatLa: acum, semnatura: date.semnatura, document: { ...v!.document, corp: alege(v!.document.corp) } })
      .where(eq(oferteVersiuni.id, v!.id))
    await tx.update(oferte).set({ stare: 'acceptata', decisaLa: acum, corp, rev: o.rev + 1, ...totaluri(o, corp) }).where(eq(oferte.id, o.id))
    await noteaza(tx, null, 'oferta', o.id, `${nume} a semnat online versiunea ${versiune}.`)
    await dupaAcceptare(tx, null, { ...o, corp }, corp)
  })
}

/* ---------- Saga ---------- */

/** Factură de probă pentru Saga, dintr-o ofertă acceptată. Nu este factură fiscală. */
export async function fisierSaga(u: Utilizator, id: string) {
  const o = await gaseste(db, u, id)
  if (o.stare !== 'acceptata') throw new Eroare('Fișierul pentru Saga se face doar dintr-o ofertă acceptată.')
  const [[s], [c]] = await Promise.all([db.select().from(setari), db.select().from(clienti).where(eq(clienti.id, o.clientId))])
  const ids = varianteDin(o.corp)
  const coduri = new Map(ids.length ? (await db.select({ id: variante.id, cod: variante.codSaga }).from(variante).where(inArray(variante.id, ids))).map((v) => [v.id, v.cod]) : [])
  const t = calculeazaOferta(o.corp, o)
  const net = (bani: number) => (o.preturiCuTva ? bani - impart(bani, o.cotaTvaBp, 10_000 + o.cotaTvaBp) : bani)
  const linii: FacturaSaga['linii'] = []
  const adauga = (descriere: string, cod: string, um: string, cant: number, brut: number) => {
    const valoareBani = net(brut)
    linii.push({ descriere, cod, um, cant, valoareBani, pretBani: cant ? impart(valoareBani, 100, cant) : 0, cotaTvaBp: o.cotaTvaBp, tvaBani: impart(valoareBani, o.cotaTvaBp, 10_000) })
  }
  for (const p of o.corp.pachete.filter(seAduna)) for (const l of p.linii) {
    const r = calculeazaLinie(l)
    adauga(l.descriere, coduri.get(l.variantaId ?? '') ?? '', l.unitate, r.cant * p.multiplicator, r.valoareBani * p.multiplicator)
    if (r.valoareMuchieBani) adauga(l.muchie!.descriere, coduri.get(l.muchie!.variantaId ?? '') ?? '', 'ML', r.mlMuchii * p.multiplicator, r.valoareMuchieBani * p.multiplicator)
  }
  if (t.discountBani) adauga('Reducere comercială', '', 'BUC', 100, -t.discountBani)
  // Bănuții din rotunjiri se duc pe linia cea mai mare, ca totalul să fie egal cu oferta.
  const mare = linii.reduce((a, b) => (b.valoareBani > a.valoareBani ? b : a))
  mare.valoareBani += t.faraTvaBani - linii.reduce((a, l) => a + l.valoareBani, 0)
  mare.tvaBani += t.tvaBani - linii.reduce((a, l) => a + l.tvaBani, 0)
  const zi = azi()
  try {
    return facturaSagaXml({
      furnizor: { nume: s!.firma, cif: s!.cif, regCom: s!.regCom, capital: '', adresa: s!.adresa, banca: s!.banca, iban: s!.iban },
      client: { nume: c!.nume, cif: c!.cif, regCom: c!.regCom, judet: c!.judet, adresa: [c!.adresa, c!.localitate].filter(Boolean).join(', '), banca: '', iban: '' },
      numar: `PROBA-${o.numar}`, data: zi, scadenta: zi, moneda: o.moneda, informatii: 'Document de probă, fără valoare fiscală', linii,
    })
  } catch (e) {
    throw new Eroare((e as Error).message)
  }
}
