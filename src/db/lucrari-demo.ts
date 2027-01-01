/** Utilaje, echipe și lucrări inventate, peste catalogul și stocul demonstrativ. Scrie doar dacă nu există încă niciun utilaj. */
import { and, asc, eq, inArray, isNull } from 'drizzle-orm'
import sharp from 'sharp'
import { clienti, db, depozite, fluxuri, incasari, jurnal, lucrari, niveluri, oferte, pontaje, preturi, produse, rezervari, sarcini, sarciniOameni, utilaje, utilizatori, variante, type StareSarcina } from './index'
import { adaugaZile, azi } from '@/lib/data'
import { linieNoua, pachetNou, piesaNoua, type Linie, type Pachet, type Piesa, type Unitate } from '@/lib/oferta/tipuri'
import { cheiPiese, fisaDeLucru } from '@/lib/oferta/lucru'
import { ascundeParola } from '@/lib/parola'
import { calendar, pasLucrator, primaLucratoare, sfarsit, type FelSarcina } from '@/lib/program'
import { actNou } from '@/servicii/acte'
import { numeVarianta, type Utilizator } from '@/servicii/comun'
import { doarAlese, mpComanda, noteazaIncasarea, porneste, salveazaLucrarea } from '@/servicii/lucrari'
import { creeazaOferta, incarcaOferta, salveazaOferta, semneazaOferta, trimiteOferta } from '@/servicii/oferte'
import { preda } from '@/servicii/sarcini'
import { listaStoc, rezerva } from '@/servicii/stoc'

export const semnaturaDemo = async () => `data:image/png;base64,${(await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="720" height="260"><path d="M70 190C120 60 160 30 165 80S110 230 130 205 210 110 235 120 200 190 235 175 285 110 300 125 275 190 310 170 345 60 375 45 340 190 375 172 430 118 450 128 420 185 460 172 560 130 640 150" fill="none" stroke="#0a0a0a" stroke-width="5" stroke-linecap="round"/></svg>')).png().toBuffer()).toString('base64')}`

const F = { fata: true, spate: false, stanga: false, dreapta: false }
const CAP = { fata: true, spate: false, stanga: true, dreapta: true }
const piesa = (denumire: string, l: number, w: number, bucati: number, muchii = F): Piesa => ({ ...piesaNoua(), denumire, lungimeMm: l * 10, latimeMm: w * 10, bucati, muchii })
type Pas = { nume: string; fel: FelSarcina; /** Zile lucrătoare față de prima zi lucrătoare de azi înainte. */ la: number; zile?: number; stare?: StareSarcina; ora?: string; oraPana?: string; utilajId?: string; oameni?: Utilizator[]; ore?: number; confirmare?: 'confirmata' | 'alta_zi'; mesaj?: string }

export async function lucrariDemo(parola: string) {
  if ((await db.select({ id: utilaje.id }).from(utilaje).limit(1)).length) return 'Există deja utilaje. Nu am schimbat nimic.'
  const toti = (await db.select().from(utilizatori).where(eq(utilizatori.activ, true))) as Utilizator[]
  const admin = toti.find((u) => u.rol === 'admin'), vanzatori = toti.filter((u) => u.rol === 'vanzator')
  const sedii = await db.select().from(depozite).where(eq(depozite.activ, true)).orderBy(asc(depozite.nume))
  if (!admin || !sedii.length) return 'Lipsesc administratorul sau depozitele. Nu am schimbat nimic.'
  const create: string[] = []
  try {
    await scrie(admin, vanzatori[0] ?? admin, vanzatori[1] ?? vanzatori[0] ?? admin, sedii, parola, create)
    return 'Am adăugat lucrările demonstrative.'
  } catch (e) {
    // Nu existau utilaje, deci nici lucrări programate: tot ce e în tabelele astea a fost scris de aici.
    await db.delete(rezervari).where(inArray(rezervari.ofertaId, create.length ? create : ['00000000-0000-0000-0000-000000000000']))
    await db.update(oferte).set({ actPentru: null, actNr: null }).where(inArray(oferte.id, create.length ? create : ['00000000-0000-0000-0000-000000000000']))
    for (const t of [pontaje, sarciniOameni, sarcini, incasari, lucrari]) await db.delete(t)
    if (create.length) await db.delete(oferte).where(inArray(oferte.id, create))
    await db.delete(utilaje)
    await db.delete(jurnal).where(eq(jurnal.fel, 'lucrare'))
    throw e
  }
}

async function scrie(admin: Utilizator, ana: Utilizator, dan: Utilizator, sedii: (typeof depozite.$inferSelect)[], parola: string, create: string[]) {
  const zi = azi(), c = calendar(), start = primaLucratoare(zi, c)
  const la = (n: number) => pasLucrator(start, n, c)
  const oradea = sedii.find((d) => d.nume.startsWith('Oradea')) ?? sedii[0]!, arad = sedii.find((d) => d.nume.startsWith('Arad')) ?? sedii.at(-1)!
  for (const [d, loc] of [[oradea, { lat: 47.0465, lng: 21.9189 }], [arad, { lat: 46.1866, lng: 21.3123 }]] as const) await db.update(depozite).set({ loc }).where(and(eq(depozite.id, d.id), isNull(depozite.loc)))

  const ascunsa = await ascundeParola(parola)
  const om = async (nume: string, email: string, telefon: string, rol: 'atelier' | 'montator', depozitId: string) => {
    await db.insert(utilizatori).values({ nume, email, telefon, rol, depozitId, parola: ascunsa, discountMaxBp: 0 }).onConflictDoNothing()
    return (await db.select().from(utilizatori).where(eq(utilizatori.email, email)))[0] as Utilizator
  }
  const relu = await om('Relu Demo', 'relu@exemplu.ro', '0700 000 011', 'atelier', oradea.id), tibi = await om('Tibi Demo', 'tibi@exemplu.ro', '0700 000 012', 'atelier', arad.id)
  const sorin = await om('Sorin Demo', 'sorin@exemplu.ro', '0700 000 013', 'montator', oradea.id), nelu = await om('Nelu Demo', 'nelu@exemplu.ro', '0700 000 014', 'montator', oradea.id)
  const [punte, cnc, muchii, punteArad] = await db.insert(utilaje).values([
    { nume: 'Fierăstrău punte', depozitId: oradea.id, mpPeZi: 1800 }, { nume: 'CNC', depozitId: oradea.id, mpPeZi: 1200 }, { nume: 'Mașină de muchii', depozitId: oradea.id, mpPeZi: null }, { nume: 'Fierăstrău punte Arad', depozitId: arad.id, mpPeZi: 1400 },
  ]).returning({ id: utilaje.id })
  for (const f of await db.select().from(fluxuri)) await db.update(fluxuri).set({ pasi: f.pasi.map((p) => ({ ...p, utilajId: p.utilajId ?? (p.nume === 'Tăiere' ? punte!.id : p.nume === 'Finisare' ? muchii!.id : null) })) }).where(eq(fluxuri.id, f.id))

  /* Piatra: cea care are plăci libere, ca lucrările să poată rezerva ceva. */
  const libere = (await listaStoc(admin, { doar: 'libere' })).filter((p) => p.fel === 'placa')
  const [nivel] = await db.select({ id: niveluri.id }).from(niveluri).where(eq(niveluri.implicit, true))
  const catalog = (await db.select({ id: variante.id, produs: produse.nume, fel: produse.fel, grosimeMm: variante.grosimeMm, finisaj: variante.finisaj, unitate: produse.unitate, bani: preturi.bani }).from(variante).innerJoin(produse, eq(produse.id, variante.produsId))
    .innerJoin(preturi, and(eq(preturi.variantaId, variante.id), eq(preturi.nivelId, nivel!.id), eq(preturi.moneda, 'RON'))).where(and(eq(produse.activ, true), eq(variante.activ, true))).orderBy(asc(produse.nume), asc(variante.id))).map((v) => ({ ...v, nume: numeVarianta(v.produs, v) }))
  const pietre = [...new Map(catalog.filter((v) => v.fel === 'material' && v.unitate === 'MP' && libere.some((p) => p.variantaId === v.id)).map((v) => [v.produs, v])).values()]
  const piatra = (i: number) => pietre[i % pietre.length]!
  const serviciu = (bucata: string, unitate: Unitate, cant: number): Linie[] => {
    const v = catalog.find((x) => x.fel !== 'material' && x.nume.startsWith(bucata))
    return v ? [{ ...linieNoua(), variantaId: v.id, descriere: v.nume, unitate, cant: Math.round(cant * 100), pretBani: v.bani }] : []
  }
  const muchie = catalog.find((x) => x.nume.startsWith('Finisare muchie'))
  const piese = (i: number, ce: string, lista: Piesa[]): Linie => {
    const p = piatra(i)
    return { ...linieNoua(), fel: 'piese', variantaId: p.id, descriere: `${ce} ${p.nume}`, unitate: 'MP', pretBani: p.bani, pierdereBp: 800, piese: lista, muchie: muchie ? { variantaId: muchie.id, descriere: muchie.nume, pretBani: muchie.bani, pretListaBani: null, costBani: null } : null }
  }
  const pachet = (denumire: string, linii: Linie[], alte: Partial<Pachet> = {}): Pachet => ({ ...pachetNou(denumire), linii, ...alte })

  const aiNostri = await db.select().from(clienti).orderBy(asc(clienti.nume))
  const client = async (nume: string, localitate: string, adresa: string, telefon: string) => {
    const deja = aiNostri.find((x) => x.nume === nume)
    return deja?.id ?? (await db.insert(clienti).values({ fel: 'persoana', nume, localitate, judet: 'Bihor', adresa, telefon, nivelId: nivel!.id }).returning({ id: clienti.id }))[0]!.id
  }
  const SEMNATURA = await semnaturaDemo()
  const semnata = async (u: Utilizator, clientId: string, semneaza: string, titlu: string, santier: string, pachete: Pachet[]) => {
    const id = await creeazaOferta(u, { clientId, titlu })
    create.push(id)
    const o = await incarcaOferta(u, id)
    await salveazaOferta(u, id, o.rev, { titlu, santier, note: o.note, valabilaPana: o.valabilaPana, discountBp: 0, corp: { pachete } })
    await trimiteOferta(u, id)
    await semneazaOferta(o.cheie, 1, { nume: semneaza, semnatura: SEMNATURA, alegeri: {} })
    return (await db.select({ id: lucrari.id }).from(lucrari).where(eq(lucrari.ofertaId, id)))[0]!.id
  }
  const loc = (u: Utilizator, id: string, lat: number, lng: number, note = '', depozitId = oradea.id) => db.select().from(lucrari).where(eq(lucrari.id, id)).then(([l]) => salveazaLucrarea(u, id, { adresa: l!.adresa, contact: l!.contact, telefon: l!.telefon, note, depozitId, harta: `${lat}, ${lng}`, avansBp: l!.avansBp }))
  const rest = async (id: string, ofertaId: string, u: Utilizator, cate = 2) => {
    const [o] = await db.select({ corp: oferte.corp }).from(oferte).where(eq(oferte.id, ofertaId))
    const ids = doarAlese(o!.corp).pachete.flatMap((p) => p.linii.map((l) => l.variantaId))
    for (const p of (await listaStoc(admin, { doar: 'libere' })).filter((x) => x.fel === 'placa' && ids.includes(x.variantaId)).slice(0, cate)) await rezerva(u, p.cod, { ofertaId, panaLa: adaugaZile(zi, 60) })
  }
  const ofertaLui = async (id: string) => (await db.select({ id: lucrari.ofertaId }).from(lucrari).where(eq(lucrari.id, id)))[0]!.id
  /** Scrie pașii direct, fiindcă o parte sunt în trecut, unde aplicația nu lasă să programezi. */
  const pasi = async (id: string, lista: Pas[], bifate = 0) => {
    const [o] = await db.select({ corp: oferte.corp }).from(lucrari).innerJoin(oferte, eq(oferte.id, lucrari.ofertaCurentaId)).where(eq(lucrari.id, id))
    const mp = await mpComanda(db, o!.corp), chei = cheiPiese(fisaDeLucru(o!.corp)), r: string[] = []
    for (const [i, p] of lista.entries()) {
      const dela = la(p.la), zile = p.zile ?? 1, panaLa = sfarsit(dela, zile, c), gata = p.stare === 'gata', urmator = lista[i + 1]
      const pauza = urmator ? Math.max(0, urmator.la - (p.la + zile)) : 0
      const [s] = await db.insert(sarcini).values({
        lucrareId: id, ordine: i + 1, nume: p.nume, fel: p.fel, stare: p.stare ?? 'programata', dela, panaLa, zile, pauza, ora: p.ora ?? '', oraPana: p.oraPana ?? '', utilajId: p.utilajId ?? null, mp: p.fel === 'atelier' ? mp : 0,
        confirmare: p.confirmare ?? '', confirmareMesaj: p.mesaj ?? '', bifate: p.fel !== 'atelier' ? [] : gata ? chei : p.stare === 'inceputa' ? chei.slice(0, bifate) : [], terminataLa: gata ? new Date(`${panaLa}T14:10:00Z`) : null, terminataDe: gata ? p.oameni?.[0]?.id ?? null : null,
      }).returning({ id: sarcini.id })
      if (p.oameni?.length) await db.insert(sarciniOameni).values(p.oameni.map((u) => ({ sarcinaId: s!.id, utilizatorId: u.id })))
      if (p.ore) for (const u of p.oameni ?? []) await db.insert(pontaje).values({ sarcinaId: s!.id, utilizatorId: u.id, inceputLa: new Date(`${dela}T07:05:00Z`), sfarsitLa: new Date(Date.parse(`${dela}T07:05:00Z`) + p.ore * 3_600_000) })
      r.push(s!.id)
    }
    return r
  }
  const plata = (u: Utilizator, id: string, bani: number, zileInUrma: number, mod: 'transfer' | 'numerar' | 'card', document: string) => noteazaIncasarea(u, id, { data: adaugaZile(zi, -zileInUrma), bani, moneda: 'RON', mod, document })
  const total = async (id: string) => (await db.select({ t: oferte.totalBani }).from(lucrari).innerJoin(oferte, eq(oferte.id, lucrari.ofertaCurentaId)).where(eq(lucrari.id, id)))[0]!.t
  const echipa = [sorin, nelu]
  const masurare = (n: number, alte: Partial<Pas> = {}): Pas => ({ nume: 'Măsurare', fel: 'masurare', la: n, oameni: [sorin], ora: '10:00', oraPana: '11:00', ...alte })
  const taiere = (n: number, alte: Partial<Pas> = {}): Pas => ({ nume: 'Tăiere', fel: 'atelier', la: n, oameni: [relu], utilajId: punte!.id, ...alte })
  const finisare = (n: number, alte: Partial<Pas> = {}): Pas => ({ nume: 'Finisare', fel: 'atelier', la: n, oameni: [relu], utilajId: muchii!.id, ...alte })

  // Terminată: predată cu semnătură și plătită.
  const familia = await client('Familia Exemplu', 'Oradea', 'Str. Livezii 12', '0700 000 069')
  const pervaze = await semnata(ana, familia, 'Radu Exemplu', 'Pervaze și glafuri', 'Str. Livezii 12, Oradea', [pachet('Pervaze', [piese(1, 'Pervaze', [piesa('Living', 180, 25, 2, CAP), piesa('Dormitor', 140, 25, 3, CAP)]), ...serviciu('Montaj pervaze', 'ML', 7.8)])])
  await loc(ana, pervaze, 47.0612, 21.9404)
  const pv = await pasi(pervaze, [masurare(-9, { stare: 'gata', ore: 1 }), taiere(-7, { stare: 'gata', ore: 3 }), finisare(-6, { stare: 'gata', ore: 4 }), { nume: 'Montaj', fel: 'montaj', la: -4, ora: '09:00', oraPana: '12:00', oameni: echipa, ore: 3, confirmare: 'confirmata' }])
  await plata(ana, pervaze, Math.round((await total(pervaze)) / 2), 15, 'transfer', 'OP 311')
  await preda(sorin, pv[3]!, { nume: 'Radu Exemplu', semnatura: SEMNATURA, observatii: '', motivFaraSemnatura: '' })
  const predata = new Date(`${la(-4)}T10:20:00Z`)
  const [{ fisa }] = (await db.select({ fisa: sarcini.procesVerbal }).from(sarcini).where(eq(sarcini.id, pv[3]!))) as [{ fisa: NonNullable<typeof sarcini.$inferSelect.procesVerbal> }]
  await db.update(sarcini).set({ terminataLa: predata, procesVerbal: { ...fisa, la: predata.toISOString() } }).where(eq(sarcini.id, pv[3]!))
  await db.update(lucrari).set({ incheiataLa: predata }).where(eq(lucrari.id, pervaze))
  await plata(ana, pervaze, (await total(pervaze)) - Math.round((await total(pervaze)) / 2), 2, 'numerar', 'Chitanța 1204')

  // Se montează în prima zi de lucru.
  const nora = await client('Nora Model', 'Oradea', 'Str. Viilor 8', '0700 000 071')
  const blat = await semnata(ana, nora, 'Nora Model', 'Blat de bucătărie în L', 'Str. Viilor 8, ap. 4, Oradea', [pachet('Bucătărie', [piese(4, 'Blat', [piesa('Blat perete', 285, 62, 1, { ...F, dreapta: true }), piesa('Blat retur', 165, 62, 1), piesa('Plintă', 285, 10, 1)]), ...serviciu('Decupaj chiuvetă', 'BUC', 1), ...serviciu('Decupaj plită', 'BUC', 1), ...serviciu('Montaj blat', 'ML', 4.5)])])
  await loc(ana, blat, 47.0721, 21.9033, 'Etaj 2, fără lift. Cheia se ia de la vecinul de la ap. 3.')
  await pasi(blat, [masurare(-6, { stare: 'gata', ore: 1 }), taiere(-3, { stare: 'gata', ore: 3 }), finisare(-2, { stare: 'gata', ore: 5 }), { nume: 'Montaj', fel: 'montaj', la: 0, ora: '09:00', oraPana: '12:00', oameni: echipa, confirmare: 'confirmata' }])
  await plata(ana, blat, Math.round((await total(blat)) / 2), 9, 'card', 'POS 88')

  // În atelier. Dacă oferta semnată din datele vechi nu are încă lucrare, pornește acum.
  const [semineu] = await db.select({ id: oferte.id }).from(oferte).leftJoin(lucrari, eq(lucrari.ofertaId, oferte.id)).where(and(eq(oferte.stare, 'acceptata'), isNull(oferte.actPentru), isNull(lucrari.id))).limit(1)
  const inAtelier = semineu ? await porneste(admin, semineu.id) : (await db.select({ id: lucrari.id }).from(lucrari).innerJoin(oferte, eq(oferte.id, lucrari.ofertaId)).leftJoin(sarcini, eq(sarcini.lucrareId, lucrari.id)).where(and(eq(lucrari.stare, 'deschisa'), isNull(sarcini.id))).limit(1))[0]?.id
  if (inAtelier) {
    await loc(admin, inAtelier, 46.9712, 21.6561, 'Vena pietrei merge pe verticală, de la poliță în jos.')
    await pasi(inAtelier, [masurare(-5, { stare: 'gata', ore: 1 }), taiere(-1, { stare: 'inceputa', zile: 2, ore: 4 }), finisare(1), { nume: 'Montaj', fel: 'montaj', la: 3, ora: '10:00', oraPana: '15:00', oameni: echipa }], 1)
    await plata(admin, inAtelier, Math.round((await total(inAtelier)) / 2), 6, 'transfer', 'OP 318')
  }

  // De măsurat, apoi atelier; clientul cere altă zi la montaj. Are și un act adițional care îi așteaptă semnătura.
  const studio = await client('Studio Linia Dreaptă SRL', 'Oradea', '', '0700 000 078')
  const scara = await semnata(ana, studio, 'Irina Model', 'Scară interioară, 16 trepte', 'Str. Parcului 3, Oradea', [pachet('Scară', [piese(2, 'Trepte', [piesa('Treaptă', 110, 32, 16, CAP), piesa('Contratreaptă', 110, 16, 17)]), ...serviciu('Montaj trepte', 'ML', 17.6)])])
  await loc(ana, scara, 47.0533, 21.9477)
  await rest(scara, await ofertaLui(scara), ana)
  await pasi(scara, [masurare(0, { ora: '14:00', oraPana: '15:30' }), taiere(2), finisare(3, { zile: 2 }), { nume: 'Montaj', fel: 'montaj', la: 6, zile: 2, ora: '08:30', oameni: echipa, confirmare: 'alta_zi', mesaj: 'Atunci avem zugravii. Se poate două zile mai târziu?' }])
  await plata(ana, scara, Math.round((await total(scara)) / 2), 1, 'transfer', 'OP 340')
  const act = await actNou(ana, scara)
  create.push(act)
  const o = await incarcaOferta(ana, act)
  const [primul, ...alte] = o.corp.pachete
  await salveazaOferta(ana, act, o.rev, { titlu: o.titlu, santier: o.santier, note: o.note, valabilaPana: o.valabilaPana, discountBp: o.discountBp, corp: { pachete: [{ ...primul!, linii: primul!.linii.map((l, i) => (i === 0 ? { ...l, piese: [...l.piese, piesa('Podest', 120, 110, 1)] } : l)) }, ...alte] } })
  await trimiteOferta(ana, act)

  // Serie la Arad: multe zile pe utilajul de acolo.
  const bloc = await client('Construct Demo SA', 'Arad', '', '0700 000 071')
  const serie = await semnata(dan, bloc, 'Paul Model', 'Trepte și podeste, scara B', 'Str. Exemplului 40, Arad', [pachet('Etaj tip', [piese(3, 'Trepte', [piesa('Treaptă', 130, 33, 18, CAP), piesa('Contratreaptă', 130, 16, 18), piesa('Podest', 260, 130, 1)]), ...serviciu('Montaj trepte', 'ML', 23.4)], { multiplicator: 4 })])
  await loc(dan, serie, 46.1754, 21.3192, 'Livrare pe etaje, etichetate.', arad.id)
  await rest(serie, await ofertaLui(serie), dan, 3)
  await pasi(serie, [masurare(-4, { stare: 'gata', oameni: [nelu], ore: 2 }), { nume: 'Tăiere', fel: 'atelier', la: -1, zile: 5, stare: 'inceputa', utilajId: punteArad!.id, oameni: [tibi], ore: 7 }, { nume: 'Finisare', fel: 'atelier', la: 4, zile: 3, oameni: [tibi] }, { nume: 'Montaj', fel: 'montaj', la: 8, zile: 4, oameni: [nelu], ora: '08:00' }], 1)
  await plata(dan, serie, Math.round((await total(serie)) / 2), 4, 'transfer', 'OP 77')

  // În atelier la CNC, cu măsurare făcută, și una abia semnată, neprogramată și fără avans.
  const pensiune = await client('Pensiunea Model SRL', 'Băile Felix', '', '0700 000 073')
  const lavoare = await semnata(dan, pensiune, 'Sanda Model', 'Blaturi de baie, 8 camere', 'Str. Izvorului 5, Băile Felix', [pachet('Baie', [piese(0, 'Blat lavoar', [piesa('Blat lavoar', 95, 52, 1, CAP)]), ...serviciu('Decupaj chiuvetă', 'BUC', 1), ...serviciu('Montaj blat', 'ML', 0.95)], { multiplicator: 8 })])
  await loc(dan, lavoare, 46.9896, 21.9762)
  await rest(lavoare, await ofertaLui(lavoare), dan, 1)
  await pasi(lavoare, [masurare(-3, { stare: 'gata', ore: 2 }), taiere(1, { utilajId: cnc!.id }), finisare(2), { nume: 'Montaj', fel: 'montaj', la: 4, ora: '10:00', oameni: echipa }])
  await plata(dan, lavoare, Math.round((await total(lavoare)) / 4), 3, 'transfer', 'OP 512')
  await semnata(dan, nora, 'Nora Model', 'Masă de terasă și bancă', 'Str. Viilor 8, Oradea', [pachet('Terasă', [piese(5, 'Blat masă', [piesa('Masă', 180, 85, 1, CAP), piesa('Bancă', 160, 40, 2, CAP)])])])
}
