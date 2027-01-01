/** Stoc, furnizori și comenzi inventate, peste catalogul existent. Scrie doar dacă nu există încă niciun depozit. */
import { and, asc, eq, inArray } from 'drizzle-orm'
import {
  comenziFurnizor, comenziLinii, db, depozite, furnizori, inventare, inventareBucati, jurnal, miscari, oferte, placi, produse, receptii, rezervari, utilizatori, variante,
} from './index'
import { adaugaZile, azi } from '@/lib/data'
import { ascundeParola } from '@/lib/parola'
import { fisaComanda, receptioneaza, salveazaComanda, salveazaCosturi, salveazaFurnizor, trimiteComanda } from '@/servicii/achizitii'
import { numeVarianta, type Utilizator } from '@/servicii/comun'
import { gasita, inchideInventar, pornesteInventar } from '@/servicii/inventar'
import { adaugaInStoc, corecteaza, listaStoc, muta, rezerva, scoate, taie } from '@/servicii/stoc'

export async function stocDemo(parola: string) {
  if ((await db.select({ id: depozite.id }).from(depozite).limit(1)).length) return 'Există deja depozite. Nu am schimbat nimic.'
  const oameni = await db.select().from(utilizatori).where(eq(utilizatori.activ, true))
  const [admin] = oameni.filter((u) => u.rol === 'admin') as Utilizator[]
  if (!admin) return 'Nu există un administrator. Nu am schimbat nimic.'
  try {
    await scrie(admin, oameni as Utilizator[], parola)
    return 'Am adăugat stocul demonstrativ.'
  } catch (e) {
    // Tabelele erau goale la pornire, deci tot ce e în ele a fost scris de aici.
    for (const t of [inventareBucati, inventare, rezervari, miscari]) await db.delete(t)
    await db.update(placi).set({ parinteId: null })
    for (const t of [placi, receptii, comenziLinii, comenziFurnizor, furnizori, depozite]) await db.delete(t)
    await db.delete(jurnal).where(inArray(jurnal.fel, ['placa', 'comanda', 'furnizor', 'inventar']))
    throw e
  }
}

async function scrie(admin: Utilizator, oameni: Utilizator[], parola: string) {
  const zi = azi()
  if (!oameni.some((u) => u.rol === 'gestionar')) await db.insert(utilizatori).values({ nume: 'Gelu Demo', email: 'gelu@exemplu.ro', rol: 'gestionar', parola: await ascundeParola(parola), discountMaxBp: 0 }).onConflictDoNothing()
  const [gelu] = (await db.select().from(utilizatori).where(eq(utilizatori.rol, 'gestionar')).limit(1)) as Utilizator[]
  const gestionar = gelu ?? admin
  const [oradea, arad] = await db.insert(depozite).values([{ nume: 'Oradea', adresa: 'Str. Exemplului 1' }, { nume: 'Arad', adresa: 'Str. Exemplului 2' }]).returning()
  const f = (nume: string, tara: string, moneda: 'EUR' | 'RON', contact: string) => salveazaFurnizor(admin, null, { nume, tara, moneda, contact, cif: '', adresa: '', telefon: '0700 000 000', email: 'comenzi@exemplu.ro', codSaga: '', note: '', activ: true })
  const [italia, turcia, cariera] = [await f('Marmi Esempio', 'Italia', 'EUR', 'Lucia Esempio'), await f('Örnek Taş', 'Turcia', 'EUR', 'Deniz Örnek'), await f('Cariera Model', 'România', 'RON', 'Vasile Model')]

  const pietre = (await db.select({ v: variante, p: produse }).from(variante).innerJoin(produse, eq(produse.id, variante.produsId)).where(and(eq(produse.fel, 'material'), eq(produse.activ, true), eq(variante.activ, true))).orderBy(asc(produse.nume), asc(variante.grosimeMm)))
    .map(({ v, p }) => ({ id: v.id, nume: numeVarianta(p.nume, v), cost: v.costBani ?? 20000, finisaj: v.finisaj, grosime: v.grosimeMm }))
  let samanta = 7
  const intre = (a: number, b: number, pas = 1) => { samanta = (samanta * 1103515245 + 12345) % 2147483648; return a + pas * (Math.floor(samanta / 65536) % (Math.floor((b - a) / pas) + 1)) }
  const raft = () => `${'ABC'[intre(0, 2)]}${intre(1, 4)}`
  const pune = (variantaId: string, fel: 'placa' | 'rest' | 'dale', lungimeMm: number, latimeMm: number, bucati: number, costMpBani: number, alte: { depozitId?: string; raft?: string; lot?: string; defecte?: string } = {}) =>
    adaugaInStoc(admin, { variantaId, fel, lungimeMm, latimeMm, bucati, costMpBani, depozitId: oradea!.id, raft: raft(), lot: '', defecte: '', consignatie: false, furnizorId: null, ...alte })

  // Două treimi din pietre sunt în curte, fiecare bloc cu plăci de aceeași mărime.
  const inOferte = new Set((await db.select({ corp: oferte.corp }).from(oferte)).flatMap((o) => o.corp.pachete.flatMap((p) => p.linii.map((l) => l.variantaId))))
  const inCurte = (p: (typeof pietre)[number], i: number) => i % 3 !== 2 || inOferte.has(p.id)
  for (const [i, p] of pietre.entries()) {
    if (!inCurte(p, i)) continue
    const unde = { depozitId: i % 4 === 1 ? arad!.id : oradea!.id, raft: raft() }
    await pune(p.id, 'placa', intre(2600, 3200, 50), intre(1500, 1950, 50), intre(inOferte.has(p.id) ? 3 : 1, 4), p.cost, { ...unde, lot: `B${intre(100, 480)}` })
    for (let r = intre(0, 2); r > 0; r--) await pune(p.id, 'rest', intre(700, 1900, 10), intre(350, 1200, 10), 1, p.cost, { depozitId: unde.depozitId, raft: 'Resturi', defecte: intre(0, 4) === 0 ? 'Colț ciobit' : '' })
  }
  const dale = pietre.find((p) => p.finisaj === 'fiamat') ?? pietre[0]!
  await pune(dale.id, 'dale', 600, 300, 340, dale.cost, { raft: 'Curte' })
  await pune(pietre.at(-1)!.id, 'dale', 600, 600, 84, pietre.at(-1)!.cost, { raft: 'Curte', depozitId: arad!.id })

  // O placă tăiată, cu resturile ei, și una spartă.
  const placiOradea = (await listaStoc(admin, { depozit: oradea!.id, fel: 'placa' })).filter((p) => p.latimeMm >= 1500)
  const [a, b, c] = [placiOradea[1]!, placiOradea[5]!, placiOradea[9]!]
  await taie(gestionar, a.cod, { ofertaId: null, resturi: [{ lungimeMm: 1150, latimeMm: 1400, bucati: 1, raft: 'Resturi' }, { lungimeMm: 620, latimeMm: 450, bucati: 1, raft: 'Resturi' }] })
  await scoate(gestionar, b.cod, { fel: 'rebut', motiv: 'Spartă la descărcat.' })
  await corecteaza(admin, c.cod, { ...c, defecte: 'Fisură fină în colțul din stânga, 12 cm' })

  // Comenzi în toate stările.
  const linie = (p: (typeof pietre)[number], lungimeMm: number, latimeMm: number, bucati: number, moneda: 'EUR' | 'RON') => ({ id: null, variantaId: p.id, fel: 'placa' as const, lungimeMm, latimeMm, bucati, pretBani: Math.round(p.cost / (moneda === 'EUR' ? 5.6 : 1.1) / 50) * 50 })
  const lipsesc = [...pietre.filter((p, i) => !inCurte(p, i)), ...pietre]
  const comanda = async (furnizorId: string, linii: ReturnType<typeof linie>[], sosireLa: string, alte: { moneda?: 'EUR' | 'RON'; consignatie?: boolean; note?: string } = {}) =>
    salveazaComanda(admin, null, { furnizorId, depozitId: oradea!.id, moneda: 'EUR', curs: 50000, consignatie: false, note: '', sosireLa, linii, ...alte })
  const primeste = async (id: string, cate: (bucati: number, i: number) => number, document: string, lot: string) =>
    receptioneaza(gestionar, id, { document, data: zi, depozitId: oradea!.id, linii: (await fisaComanda(admin, id)).linii.map((l, i) => ({ linieId: l.id, bucati: cate(l.bucati, i), lungimeMm: l.lungimeMm - 30, latimeMm: l.latimeMm - 20, raft: raft(), lot })) })

  const sosita = await comanda(italia, [linie(lipsesc[0]!, 3000, 1800, 5, 'EUR'), linie(lipsesc[1]!, 2900, 1700, 3, 'EUR')], adaugaZile(zi, -4))
  await trimiteComanda(admin, sosita)
  await primeste(sosita, (n) => n, 'Factura 118', 'B512')
  await salveazaCosturi(admin, (await fisaComanda(admin, sosita)).receptii[0]!.id, { curs: 50450, transportBani: 320000, inCatalog: false })
  const inParte = await comanda(turcia, [linie(lipsesc[2]!, 2800, 1600, 6, 'EUR'), linie(pietre[0]!, 2850, 1650, 4, 'EUR')], adaugaZile(zi, 3))
  await trimiteComanda(admin, inParte)
  await primeste(inParte, (n, i) => (i === 0 ? n - 2 : 0), 'Aviz 2041', 'B77')
  await trimiteComanda(admin, await comanda(italia, [linie(lipsesc[3]!, 3100, 1850, 4, 'EUR'), linie(lipsesc[4]!, 3000, 1900, 6, 'EUR')], adaugaZile(zi, 9), { note: 'Plăci din același bloc, numerotate.' }))
  await trimiteComanda(admin, await comanda(cariera, [linie(dale, 2700, 1500, 8, 'RON')], adaugaZile(zi, -2), { moneda: 'RON' }))
  await comanda(turcia, [linie(pietre[3]!, 2900, 1700, 5, 'EUR')], adaugaZile(zi, 30))
  const consignatie = await comanda(italia, [linie(lipsesc[5]!, 3000, 1900, 3, 'EUR')], adaugaZile(zi, -10), { consignatie: true })
  await trimiteComanda(admin, consignatie)
  const [prima] = await primeste(consignatie, (n) => n, 'Aviz 77', 'B901')
  await scoate(gestionar, prima!, { fel: 'consum', motiv: '' })

  // Rezervări pentru ofertele deschise și una pe cale să expire.
  const libere = async () => (await listaStoc(admin, { doar: 'libere' })).filter((p) => p.fel === 'placa')
  for (const o of await db.select().from(oferte).where(inArray(oferte.stare, ['ciorna', 'trimisa', 'acceptata'])).orderBy(asc(oferte.numar))) {
    const ids = o.corp.pachete.filter((p) => !p.alegere || p.selectat).flatMap((p) => p.linii.map((l) => l.variantaId))
    const gasite = (await libere()).filter((p) => ids.includes(p.variantaId)).slice(0, 2)
    const cine = oameni.find((u) => u.id === o.responsabilId) ?? admin
    for (const [i, p] of gasite.entries()) await rezerva(cine, p.cod, { ofertaId: o.id, panaLa: adaugaZile(zi, 1 + i * 6) })
  }

  // Inventarul de la Arad: totul găsit, mai puțin o bucată.
  const inv = await pornesteInventar(gestionar, arad!.id)
  const laArad = await listaStoc(admin, { depozit: arad!.id })
  const negasita = laArad.find((p) => p.fel === 'rest') ?? laArad.at(-1)!
  for (const p of laArad) if (p.cod !== negasita.cod) await gasita(gestionar, inv, p.cod, p.fel === 'dale' ? { bucati: p.bucati - 2 } : {})
  await inchideInventar(gestionar, inv)
  const mutata = (await libere()).find((p) => p.depozitId === oradea!.id)
  if (mutata) await muta(gestionar, mutata.cod, oradea!.id, 'Atelier')
}
