/** Date demonstrative: firme, persoane, pietre și prețuri inventate. */
import { existsSync, readFileSync } from 'node:fs'
import { eq } from 'drizzle-orm'
import sharp from 'sharp'
import { cereri, cereriNote, clienti, db, imagini, niveluri, oferte, oferteVersiuni, preturi, preturiClient, produse, setari, sql, utilizatori, variante } from './index'
import { stocDemo } from './stoc-demo'
import { adaugaZile, azi } from '@/lib/data'
import { pregatesteImagine } from '@/lib/imagine'
import { ascundeParola } from '@/lib/parola'
import { linieNoua, pachetNou, piesaNoua, type Linie, type Pachet, type Unitate } from '@/lib/oferta/tipuri'
import { creeazaOferta, incarcaOferta, refuzaOferta, salveazaOferta, semneazaOferta, trimiteOferta } from '@/servicii/oferte'
import type { Utilizator } from '@/servicii/comun'

const PAROLA_STIUTA = 'demo-marmorex'
const parolaDemo = process.env.PAROLA_DEMO || PAROLA_STIUTA
if (process.env.NODE_ENV === 'production' && (process.env.DATE_DEMO !== 'da' || parolaDemo === PAROLA_STIUTA || parolaDemo.length < 12)) {
  console.error('Pe un server, datele demonstrative cer DATE_DEMO=da și o PAROLA_DEMO proprie, de cel puțin 12 caractere.')
  process.exit(1)
}
if ((await db.select({ id: setari.id }).from(setari)).length) {
  console.log('Baza are deja date. Nu am schimbat nimic.')
  await sql.end()
  process.exit(0)
}

/**
 * Materiale și poze reale. Nu stau în cod: vin din `date-locale/` pe calculator, sau din MATERIALE_DEMO (același JSON)
 * și POZE_DEMO (adresa dosarului cu poze) pe server. Fără ele rămân cele inventate.
 */
type Local = { inlocuiri: Record<string, { nume: string; categorie: string; poza: string }>; extra: { nume: string; categorie: string; pret: number; poza: string }[] }
const faraLocale = process.env.FARA_DATE_LOCALE === 'da'
const dinFisier = !faraLocale && existsSync('date-locale/materiale.json')
const local: Local = dinFisier ? JSON.parse(readFileSync('date-locale/materiale.json', 'utf8'))
  : !faraLocale && process.env.MATERIALE_DEMO && process.env.POZE_DEMO ? JSON.parse(process.env.MATERIALE_DEMO) : { inlocuiri: {}, extra: [] }
// Pozele se aduc înainte de prima scriere, ca o poză lipsă să nu lase baza pe jumătate.
const pozeReale = new Map(await Promise.all([...Object.values(local.inlocuiri), ...local.extra].map(async ({ poza: f }) => {
  if (dinFisier) return [f, readFileSync(`date-locale/poze/${f}`)] as const
  const r = await fetch(new URL(f, process.env.POZE_DEMO), { signal: AbortSignal.timeout(20_000) })
  if (!r.ok) throw new Error(`Poza ${f} nu se poate descărca (${r.status}).`)
  return [f, Buffer.from(await r.arrayBuffer())] as const
})))

const zi = azi()
const inUrma = (n: number) => new Date(Date.now() - n * 86_400_000)

await db.insert(setari).values({
  id: 1, firma: 'Marmorex Demo SRL', cif: 'RO00000001', regCom: 'J00/000/2000', adresa: 'Str. Exemplului 1, Oradea, Bihor',
  telefon: '0700 000 000', email: 'oferte@exemplu.ro', banca: 'Banca Exemplu', iban: 'RO00XXXX0000000000000000',
  cotaTvaBp: 2100, curs: 50000, valabilitateZile: 7,
  note: 'Prețurile nu includ adezivul și materialele de montaj.\nCantitățile finale se confirmă după măsurătoare.\nAvans 50% la comandă, restul înainte de montaj.',
})

const parola = await ascundeParola(parolaDemo)
const [admin, ana, dan] = (await db.insert(utilizatori).values([
  { nume: 'Mara Demo', email: 'mara@exemplu.ro', telefon: '0700 000 001', rol: 'admin', parola, discountMaxBp: 10000 },
  { nume: 'Ana Demo', email: 'ana@exemplu.ro', telefon: '0700 000 002', rol: 'vanzator', parola, discountMaxBp: 500 },
  { nume: 'Dan Demo', email: 'dan@exemplu.ro', telefon: '0700 000 003', rol: 'vanzator', parola, discountMaxBp: 1000 },
]).returning()) as unknown as [Utilizator, Utilizator, Utilizator]

const [standard, arhitect, constructor] = (await db.insert(niveluri).values([
  { nume: 'Standard', implicit: true }, { nume: 'Arhitect' }, { nume: 'Constructor' },
]).returning()) as unknown as [{ id: string }, { id: string }, { id: string }]

const real = (t: string) => Object.entries(local.inlocuiri).reduce((a, [k, v]) => a.replaceAll(k, v.nume), t)
async function poza(continut: Buffer) {
  const [i] = await db.insert(imagini).values({ tip: 'image/jpeg', date: await pregatesteImagine(continut) }).returning({ id: imagini.id })
  return `/imagini/${i!.id}`
}

const semnaturaDemo = async () => `data:image/png;base64,${(await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="720" height="260"><path d="M70 190C120 60 160 30 165 80S110 230 130 205 210 110 235 120 200 190 235 175 285 110 300 125 275 190 310 170 345 60 375 45 340 190 375 172 430 118 450 128 420 185 460 172 560 130 640 150" fill="none" stroke="#0a0a0a" stroke-width="5" stroke-linecap="round"/></svg>')).png().toBuffer()).toString('base64')}`

type V = [grosimeMm: number | null, finisaj: string, cost: number, pret: number]
const ids = new Map<string, string>()
let cod = 1
async function produs(nume: string, fel: 'material' | 'serviciu' | 'produs', categorie: string, unitate: Unitate, imagine: string | Buffer, vs: V[]) {
  const l = local.inlocuiri[nume]
  const [p] = await db.insert(produse).values({ nume: l?.nume ?? nume, fel, categorie: l?.categorie ?? categorie, unitate, imagine: l ? await poza(pozeReale.get(l.poza)!) : imagine && (await poza(typeof imagine === 'string' ? readFileSync(imagine) : imagine)) }).returning()
  for (const [grosimeMm, finisaj, cost, pret] of vs) {
    const [v] = await db.insert(variante).values({ produsId: p!.id, grosimeMm, finisaj, codSaga: String(cod++).padStart(5, '0'), costBani: cost * 100 }).returning()
    await db.insert(preturi).values([[standard.id, 1], [arhitect.id, 0.92], [constructor.id, 0.85]].map(([nivelId, k]) => ({
      variantaId: v!.id, nivelId: nivelId as string, bani: Math.round(pret * (k as number)) * 100, moneda: 'RON' as const,
    })))
    ids.set(`${nume}/${grosimeMm ?? ''}/${finisaj}`, v!.id)
  }
}
const m = (nume: string, categorie: string, imagine: string, vs: V[]) => produs(nume, 'material', categorie, 'MP', `src/db/pietre-demo/${imagine}.webp`, vs)
await m('Gri Pietroasa', 'Granit', 'gri-pietroasa', [[20, 'lustruit', 190, 340], [20, 'fiamat', 205, 365], [30, 'lustruit', 265, 470]])
await m('Negru Crișana', 'Granit', 'negru-crisana', [[20, 'lustruit', 290, 520], [20, 'antichizat', 310, 560], [30, 'lustruit', 400, 710]])
await m('Roz Beiuș', 'Granit', 'roz-beius', [[20, 'lustruit', 175, 310], [20, 'fiamat', 190, 335]])
await m('Alba Codru', 'Marmură', 'alba-codru', [[20, 'lustruită', 430, 780], [20, 'mată', 430, 780]])
await m('Roșu Codru', 'Marmură', 'rosu-codru', [[20, 'lustruită', 510, 920]])
await m('Verde Iza', 'Marmură', 'verde-iza', [[20, 'lustruită', 560, 1010]])
await m('Cuarț Apuseni', 'Quartz compozit', 'cuart-apuseni', [[20, 'lustruit', 480, 860], [30, 'lustruit', 650, 1150]])
await m('Noapte de Criș', 'Quartz compozit', 'noapte-de-cris', [[20, 'mat', 495, 890]])
await m('Travertin Someș', 'Travertin', 'travertin-somes', [[20, 'șlefuit', 260, 470], [30, 'periat', 340, 610]])
await m('Onix Retezat', 'Onix', 'onix-retezat', [[20, 'lustruit', 1450, 2600]])
for (const e of local.extra) await produs(e.nume, 'material', e.categorie, 'MP', pozeReale.get(e.poza)!, [[20, 'lustruit', Math.round(e.pret * 0.55), e.pret]])
const s = (nume: string, categorie: string, unitate: Unitate, cost: number, pret: number) => produs(nume, 'serviciu', categorie, unitate, '', [[null, '', cost, pret]])
await s('Finisare muchie dreaptă', 'Prelucrare', 'ML', 14, 35)
await s('Finisare muchie semirotundă', 'Prelucrare', 'ML', 24, 60)
await s('Bandă antiderapantă', 'Prelucrare', 'ML', 9, 25)
await s('Decupaj chiuvetă sub blat', 'Prelucrare', 'BUC', 110, 280)
await s('Decupaj plită', 'Prelucrare', 'BUC', 70, 180)
await s('Gaură baterie', 'Prelucrare', 'BUC', 15, 40)
await s('Montaj blat', 'Montaj', 'ML', 90, 190)
await s('Montaj trepte', 'Montaj', 'ML', 55, 120)
await s('Montaj placaj', 'Montaj', 'MP', 75, 150)
await s('Montaj pervaze', 'Montaj', 'ML', 35, 80)
await s('Măsurătoare la fața locului', 'Montaj', 'BUC', 80, 150)
await produs('Impregnant efect natural, 1 L', 'produs', 'Întreținere', 'BUC', '', [[null, '', 48, 95]])

const client = async (fel: 'firma' | 'persoana', nume: string, localitate: string, nivelId: string, alte: Partial<typeof clienti.$inferInsert> = {}) =>
  (await db.insert(clienti).values({ fel, nume, localitate, judet: localitate === 'Arad' ? 'Arad' : 'Bihor', nivelId, telefon: '0700 000 0' + (10 + ids.size + Math.floor(nume.length)), ...alte }).returning())[0]!.id
const vila = await client('persoana', 'Familia Exemplu', 'Oradea', standard.id, { adresa: 'Str. Livezii 12' })
const studio = await client('firma', 'Studio Linia Dreaptă SRL', 'Oradea', arhitect.id, { cif: 'RO00000011', regCom: 'J00/011/2010', contact: 'Irina Model', email: 'studio@exemplu.ro', codSaga: '00011' })
const bloc = await client('firma', 'Construct Demo SA', 'Arad', constructor.id, { cif: 'RO00000012', regCom: 'J00/012/2005', contact: 'Paul Model', email: 'achizitii@exemplu.ro', codSaga: '00012' })
const hotel = await client('firma', 'Pensiunea Model SRL', 'Băile Felix', standard.id, { cif: 'RO00000013', contact: 'Sanda Model', codSaga: '00013' })
const ioana = await client('persoana', 'Ioana Model', 'Salonta', standard.id)
await db.insert(preturiClient).values({ clientId: bloc, variantaId: ids.get('Gri Pietroasa/20/lustruit')!, bani: 27500, moneda: 'RON', pana: adaugaZile(zi, 60) })

/* Oferte */
const cheieV = (k: string) => { const v = ids.get(k); if (!v) throw new Error(k); return v }
const simpla = (k: string, descriere: string, unitate: Unitate, cant: number, pret: number): Linie => ({ ...linieNoua(), variantaId: cheieV(k), descriere: real(descriere), unitate, cant: Math.round(cant * 100), pretBani: pret * 100 })
const F = { fata: true, spate: false, stanga: false, dreapta: false }
const piesa = (denumire: string, l: number, w: number, bucati: number, muchii = F) => ({ ...piesaNoua(), denumire, lungimeMm: l * 10, latimeMm: w * 10, bucati, muchii })
const piese = (k: string, descriere: string, pret: number, lista: ReturnType<typeof piesa>[], muchie: [string, number] | null = ['Finisare muchie dreaptă', 35], unitate: Unitate = 'MP'): Linie => ({
  ...linieNoua(), fel: 'piese', variantaId: cheieV(k), descriere: real(descriere), unitate, pretBani: pret * 100, pierdereBp: unitate === 'MP' ? 800 : 0, piese: lista,
  muchie: muchie && { variantaId: cheieV(`${muchie[0]}//`), descriere: muchie[0], pretBani: muchie[1] * 100, pretListaBani: null, costBani: null },
})
const pachet = (denumire: string, linii: Linie[], alte: Partial<Pachet> = {}): Pachet => ({ ...pachetNou(real(denumire)), linii, ...alte })
async function oferta(u: Utilizator, clientId: string, titlu: string, pachete: Pachet[], alte: { santier?: string; discountBp?: number; cerereId?: string } = {}) {
  const id = await creeazaOferta(u, { clientId, titlu, cerereId: alte.cerereId })
  const o = await incarcaOferta(u, id)
  await salveazaOferta(u, id, o.rev, { titlu, santier: alte.santier ?? '', note: o.note, valabilaPana: o.valabilaPana, discountBp: alte.discountBp ?? 0, corp: { pachete } })
  return id
}
const dateaza = async (id: string, acumZile: number, valabilZile = 7) => {
  await db.update(oferte).set({ trimisaLa: inUrma(acumZile), creataLa: inUrma(acumZile + 1), valabilaPana: adaugaZile(zi, valabilZile - acumZile) }).where(eq(oferte.id, id))
  await db.update(oferteVersiuni).set({ trimisaLa: inUrma(acumZile) }).where(eq(oferteVersiuni.ofertaId, id))
}
const TOATE = { fata: true, spate: true, stanga: true, dreapta: true }
const CAP = { fata: true, spate: false, stanga: true, dreapta: true }

const scara = await oferta(ana, vila, 'Scară interioară și pervaze', [
  pachet('Scară', [
    piese('Negru Crișana/20/lustruit', 'Trepte și contratrepte Negru Crișana, 2 cm, lustruit', 520, [piesa('Treaptă', 120, 33, 14, CAP), piesa('Contratreaptă', 120, 15.5, 15, { ...F, fata: false }), piesa('Podest', 125, 120, 1)]),
    simpla('Bandă antiderapantă//', 'Bandă antiderapantă', 'ML', 16.8, 25),
    simpla('Montaj trepte//', 'Montaj trepte', 'ML', 34.8, 120),
  ]),
  pachet('Pervaze', [
    piese('Alba Codru/20/lustruită', 'Pervaze Alba Codru, 2 cm, lustruită', 780, [piesa('Living', 180, 25, 2, CAP), piesa('Dormitor', 140, 25, 3, CAP), piesa('Baie', 70, 20, 1, CAP)]),
    simpla('Montaj pervaze//', 'Montaj pervaze', 'ML', 8.5, 80),
  ]),
], { santier: 'Str. Livezii 12, Oradea' })

const blat = await oferta(ana, studio, 'Blat bucătărie cu insulă', [
  pachet('Cuarț Apuseni', [piese('Cuarț Apuseni/20/lustruit', 'Blat Cuarț Apuseni, 2 cm, lustruit', 791, [piesa('Blat perete', 310, 62, 1, { ...F, dreapta: true }), piesa('Blat retur', 185, 62, 1), piesa('Insulă', 220, 100, 1, TOATE)])], { alegere: 'Material blat', selectat: true }),
  pachet('Noapte de Criș', [piese('Noapte de Criș/20/mat', 'Blat Noapte de Criș, 2 cm, mat', 819, [piesa('Blat perete', 310, 62, 1, { ...F, dreapta: true }), piesa('Blat retur', 185, 62, 1), piesa('Insulă', 220, 100, 1, TOATE)])], { alegere: 'Material blat', selectat: false }),
  pachet('Prelucrare și montaj', [
    simpla('Decupaj chiuvetă sub blat//', 'Decupaj chiuvetă sub blat', 'BUC', 1, 258), simpla('Decupaj plită//', 'Decupaj plită', 'BUC', 1, 166),
    simpla('Gaură baterie//', 'Gaură baterie', 'BUC', 1, 37), simpla('Montaj blat//', 'Montaj blat', 'ML', 7.15, 175),
  ]),
], { santier: 'Apartament, str. Parcului 3, Oradea', discountBp: 300 })
await trimiteOferta(ana, blat); await dateaza(blat, 2)

const bai = await oferta(dan, bloc, 'Blaturi baie, bloc C', [
  pachet('Baie tip', [
    piese('Gri Pietroasa/20/lustruit', 'Blat baie Gri Pietroasa, 2 cm, lustruit', 275, [piesa('Blat lavoar', 90, 50, 1, CAP)]),
    simpla('Decupaj chiuvetă sub blat//', 'Decupaj lavoar sub blat', 'BUC', 1, 238), simpla('Montaj blat//', 'Montaj blat', 'ML', 0.9, 162),
  ], { multiplicator: 24, cumulat: true }),
], { santier: 'Bloc C, Arad' })
await trimiteOferta(dan, bai); await dateaza(bai, 9, 21)

const teren = await oferta(dan, hotel, 'Placare terasă și trepte exterioare', [
  pachet('Terasă', [simpla('Roz Beiuș/20/fiamat', 'Placaj Roz Beiuș, 2 cm, fiamat', 'MP', 86.4, 335), simpla('Montaj placaj//', 'Montaj placaj', 'MP', 86.4, 150)]),
  pachet('Trepte', [piese('Roz Beiuș/20/fiamat', 'Trepte Roz Beiuș, 2 cm, fiamat', 335, [piesa('Treaptă', 150, 35, 9, CAP)]), simpla('Montaj trepte//', 'Montaj trepte', 'ML', 13.5, 120)]),
], { santier: 'Băile Felix' })
await trimiteOferta(dan, teren); await dateaza(teren, 16, 30)

const semineu = await oferta(ana, ioana, 'Placare șemineu', [
  pachet('Șemineu', [piese('Verde Iza/20/lustruită', 'Placare Verde Iza, 2 cm, lustruită', 1010, [piesa('Fronton', 160, 110, 1), piesa('Laterale', 45, 110, 2), piesa('Poliță', 180, 35, 1, CAP)]), simpla('Montaj placaj//', 'Montaj placaj', 'MP', 3.4, 150)]),
])
await trimiteOferta(ana, semineu); await dateaza(semineu, 20, 30)
// Un traseu de mână, ca semnătură demonstrativă.
const SEMNATURA = await semnaturaDemo()
const [rand] = await db.select().from(oferte).where(eq(oferte.id, semineu))
await semneazaOferta(rand!.cheie, 1, { nume: 'Ioana Model', semnatura: SEMNATURA, alegeri: {} })

const masa = await oferta(ana, studio, 'Masă din onix', [pachet('Masă', [piese('Onix Retezat/20/lustruit', 'Blat masă Onix Retezat, 2 cm, lustruit', 2392, [piesa('Blat', 200, 95, 1, TOATE)])])])
await trimiteOferta(ana, masa); await dateaza(masa, 25, 10)
await refuzaOferta(ana, masa, 'Buget depășit, a ales altă piatră')

const hol = await oferta(ana, hotel, 'Pardoseală hol recepție', [pachet('Hol', [simpla('Travertin Someș/20/șlefuit', 'Placaj Travertin Someș, 2 cm, șlefuit', 'MP', 42, 470), simpla('Montaj placaj//', 'Montaj placaj', 'MP', 42, 150)])], { discountBp: 1200 })
await trimiteOferta(ana, hol)

/* Cereri */
const cerere = async (u: Utilizator, nume: string, lucrare: string, sursa: string, valoare: number | null, revenire: number | null, alte: Partial<typeof cereri.$inferInsert> = {}) =>
  (await db.insert(cereri).values({ nume, lucrare, sursa, telefon: '0700 000 0' + Math.abs(nume.length * 7 % 90 + 10), valoareBani: valoare && valoare * 100, revenireLa: revenire === null ? null : adaugaZile(zi, revenire), responsabilId: u.id, ...alte }).returning())[0]!.id
await cerere(ana, 'Radu Model', 'Blat de bucătărie în L, aproximativ 5 ml\nVrea să vadă plăcile la sediu.', 'Site', 6500, 0)
const c2 = await cerere(ana, 'Carmen Model', 'Trepte exterioare, 11 bucăți', 'Recomandare', 9000, -2, { stare: 'contactata' })
await cerere(dan, 'Cabinet Exemplu SRL', 'Recepție placată și două blaturi de baie', 'Arhitect', 18000, 0, { stare: 'contactata' })
await cerere(dan, 'Victor Model', 'Pervaze pentru casă nouă, 12 ferestre', 'Facebook', 4200, 3)
await cerere(ana, 'Lia Model', 'Glafuri exterioare', 'Telefon', 1500, null, { stare: 'pierduta', motivPierdere: 'A găsit termen mai scurt' })
await db.insert(cereriNote).values({ cerereId: c2, utilizatorId: ana.id, text: 'Trimite schița scării până miercuri. Întreabă și de bandă antiderapantă.', la: inUrma(3) })
await db.update(oferte).set({ titlu: 'Scară interioară și pervaze' }).where(eq(oferte.id, scara))

console.log(await stocDemo(parolaDemo))
console.log(`Gata. Intră cu ${admin.email}, ${ana.email}, ${dan.email} sau gelu@exemplu.ro, ${parolaDemo === PAROLA_STIUTA ? `parola ${PAROLA_STIUTA}` : 'cu parola din PAROLA_DEMO'}.`)
await sql.end()
