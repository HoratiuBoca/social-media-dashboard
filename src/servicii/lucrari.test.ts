import { eq, sql as q } from 'drizzle-orm'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db, fluxuri, lucrari, oferte, pontaje, sarcini, sql, utilaje, zileBlocate } from '@/db'
import { adaugaZile, azi } from '@/lib/data'
import { piesaNoua, type Linie } from '@/lib/oferta/tipuri'
import { calendar, pasLucrator, primaLucratoare } from '@/lib/program'
import { actNou, renuntaLaAct } from './acte'
import { anuleazaIncasarea, anuleazaLucrarea, fisaLucrarii, listaLucrari, noteazaIncasarea, porneste, salveazaLucrarea } from './lucrari'
import * as of from './oferte'
import { listaOferte, panouAzi } from './panou'
import { bazaDeProba, corpCu } from './proba'
import * as pr from './program'
import * as sa from './sarcini'
import * as st from './stoc'

let b: Awaited<ReturnType<typeof bazaDeProba>>
let fluxId: string
const PAS = { pauza: 0, utilajId: null, omId: null }
beforeEach(async () => {
  b = await bazaDeProba()
  const [f] = await db.insert(fluxuri).values({ nume: 'Blat', implicit: true, pasi: [{ ...PAS, nume: 'Măsurare', fel: 'masurare', zile: 1, pauza: 2 }, { ...PAS, nume: 'Tăiere', fel: 'atelier', zile: 1 }, { ...PAS, nume: 'Montaj', fel: 'montaj', zile: 1 }] }).returning()
  fluxId = f!.id
})
afterAll(() => sql.end())

const SEMN = 'data:image/png;base64,iVBORw0KGgo='
const piesa = (lungimeMm: number, bucati = 1) => ({ ...piesaNoua(), denumire: 'Blat', lungimeMm, latimeMm: 600, bucati, muchii: { fata: false, spate: false, stanga: false, dreapta: false } })
const blat = (): Partial<Linie> => ({ variantaId: b.varianta.id, fel: 'piese', unitate: 'MP', pretBani: 36000, descriere: 'Granit Probă', piese: [piesa(2000), piesa(1000, 2)] })
const scrie = (id: string, rev: number, corp: unknown, alte = {}, u = b.ana) => of.salveazaOferta(u, id, rev, { titlu: 'Blat bucătărie', santier: 'Str. Model 1', note: '', valabilaPana: adaugaZile(azi(), 7), discountBp: 0, corp, ...alte })
async function oferta(linii = [blat()], u = b.ana, corp: unknown = corpCu(...linii)) {
  const id = await of.creeazaOferta(u, { clientId: b.client.id, titlu: 'Blat bucătărie' })
  await scrie(id, (await of.incarcaOferta(u, id)).rev, corp, {}, u)
  return id
}
async function comanda(linii = [blat()], u = b.ana) {
  const id = await oferta(linii, u)
  await of.trimiteOferta(u, id)
  await of.acceptaOferta(u, id)
  const [l] = await db.select().from(lucrari).where(eq(lucrari.ofertaId, id))
  return l!
}
const lucreaza = calendar()
const peste = (n: number) => pasLucrator(primaLucratoare(azi(), lucreaza), n, lucreaza)
const programata = async (l: { id: string }, montaj = peste(10), alte = {}) => {
  await pr.programeaza(b.ana, l.id, { fluxId, montaj, ora: '09:00', oraPana: '12:00', oameni: [b.sorin.id], inghesuit: false, ...alte })
  return pasii(l)
}
const pasii = (l: { id: string }) => db.select().from(sarcini).where(eq(sarcini.lucrareId, l.id)).orderBy(sarcini.ordine)
const rand = async (id: string) => (await db.select().from(lucrari).where(eq(lucrari.id, id)))[0]!
const act = async (l: { id: string }, schimba: (corp: ReturnType<typeof corpCu>) => unknown, alte = {}) => {
  const id = await actNou(b.ana, l.id)
  const o = await of.incarcaOferta(b.ana, id)
  await scrie(id, o.rev, schimba(o.corp as ReturnType<typeof corpCu>), alte)
  return id
}
const cuLinie = (corp: ReturnType<typeof corpCu>, l: Partial<Linie>) => ({ pachete: corp.pachete.map((p, i) => (i ? p : { ...p, linii: [...p.linii, corpCu(l).pachete[0]!.linii[0]!] })) })
const decupaj: Partial<Linie> = { descriere: 'Decupaj chiuvetă', unitate: 'BUC', cant: 100, pretBani: 28000 }

describe('deschiderea lucrării', () => {
  it('pornește singură la semnarea online, o singură dată', async () => {
    const id = await oferta()
    await of.trimiteOferta(b.ana, id)
    const [o] = await db.select().from(oferte).where(eq(oferte.id, id))
    const r = await Promise.allSettled([1, 2].map(() => of.semneazaOferta(o!.cheie, 1, { nume: 'Ion', semnatura: SEMN, alegeri: {} })))
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1)
    const l = await db.select().from(lucrari)
    expect(l).toHaveLength(1)
    expect(l[0]).toMatchObject({ numar: `L-${azi().slice(0, 4)}-0001`, ofertaId: id, ofertaCurentaId: id, adresa: 'Str. Model 1', avansBp: 5000 })
  })
  it('pentru o ofertă acceptată mai demult se pornește de mână, iar a doua oară întoarce aceeași lucrare', async () => {
    const l = await comanda()
    await db.delete(lucrari)
    const nou = await porneste(b.ana, l.ofertaId)
    expect(await porneste(b.mara, l.ofertaId)).toBe(nou)
    await expect(porneste(b.dan, l.ofertaId)).rejects.toThrow('nu ai acces')
  })
  it('vânzătorul vede doar lucrările lui, atelierul pe toate, dar fără niciun preț', async () => {
    const l = await comanda()
    expect(await listaLucrari(b.dan)).toHaveLength(0)
    await expect(fisaLucrarii(b.dan, l.id)).rejects.toThrow('nu ai acces')
    for (const u of [b.relu, b.sorin, b.gelu]) {
      const [lista, fisa] = [await listaLucrari(u), await fisaLucrarii(u, l.id)]
      expect(lista).toHaveLength(1)
      expect(fisa.fisa[0]!.linii[0]!.piese).toHaveLength(2)
      for (const x of [lista, fisa]) expect(JSON.stringify(x)).not.toMatch(/"(pretBani|costBani|totalBani|valoareBani|bani|costMpBani)":[^n]/)
    }
    expect((await fisaLucrarii(b.ana, l.id)).bani!.total).toBeGreaterThan(0)
  })
  it('datele se schimbă de cine conduce, iar un link scurt de hartă este explicat', async () => {
    const l = await comanda()
    const date = { adresa: 'Str. Nouă 2', contact: 'Ion', telefon: '0700', note: 'Etaj 3', depozitId: b.oradea.id, harta: '47.0465, 21.9189', avansBp: 3000 }
    await salveazaLucrarea(b.ana, l.id, date)
    expect(await rand(l.id)).toMatchObject({ adresa: 'Str. Nouă 2', loc: { lat: 47.0465, lng: 21.9189 }, avansBp: 3000 })
    await expect(salveazaLucrarea(b.ana, l.id, { ...date, harta: 'https://maps.app.goo.gl/x' })).rejects.toThrow('Linkurile scurte')
    await expect(salveazaLucrarea(b.sorin, l.id, date)).rejects.toThrow('Nu ai dreptul')
  })
})

describe('avans și încasări', () => {
  it('adună la cursul ofertei, iar anularea scade înapoi', async () => {
    const l = await comanda()
    const inainte = (await fisaLucrarii(b.ana, l.id)).bani!
    expect(inainte.avans).toBe(Math.round(inainte.total / 2))
    await noteazaIncasarea(b.ana, l.id, { data: azi(), bani: 10000, moneda: 'EUR', mod: 'numerar', document: '' })
    await noteazaIncasarea(b.ana, l.id, { data: azi(), bani: 5000, moneda: 'RON', mod: 'transfer', document: 'OP 12' })
    const cu = (await fisaLucrarii(b.ana, l.id)).bani!
    expect([cu.incasat, cu.rest]).toEqual([55000, inainte.total - 55000])
    await anuleazaIncasarea(b.ana, l.id, cu.plati[0]!.id)
    await expect(anuleazaIncasarea(b.ana, l.id, cu.plati[0]!.id)).rejects.toThrow('deja anulată')
    expect((await fisaLucrarii(b.ana, l.id)).bani!.incasat).toBe(5000)
  })
  it('refuză suma zero, data din viitor și omul fără drept', async () => {
    const l = await comanda()
    const i = { data: azi(), bani: 100, moneda: 'RON', mod: 'card', document: '' } as const
    await expect(noteazaIncasarea(b.ana, l.id, { ...i, bani: 0 })).rejects.toThrow('Scrie suma')
    await expect(noteazaIncasarea(b.ana, l.id, { ...i, data: adaugaZile(azi(), 1) })).rejects.toThrow('viitor')
    await expect(noteazaIncasarea(b.relu, l.id, i)).rejects.toThrow('Nu ai dreptul')
  })
})

describe('acte adiționale', () => {
  it('intră în vigoare doar la semnare și schimbă totalul, mp și fișa', async () => {
    const l = await comanda()
    const pasi = await programata(l)
    expect(pasi[1]!.mp).toBe(240)
    const inainte = (await fisaLucrarii(b.ana, l.id)).bani!.total
    const id = await act(l, (c) => cuLinie(c, { ...blat(), piese: [piesa(1000)] }))
    await of.trimiteOferta(b.ana, id)
    expect((await fisaLucrarii(b.ana, l.id)).bani!.total).toBe(inainte)
    const [o] = await db.select().from(oferte).where(eq(oferte.id, id))
    expect(o!.numar).toMatch(/-A1$/)
    await of.semneazaOferta(o!.cheie, 1, { nume: 'Ion', semnatura: SEMN, alegeri: {} })
    await expect(of.semneazaOferta(o!.cheie, 1, { nume: 'Ion', semnatura: SEMN, alegeri: {} })).rejects.toThrow('deja semnat')
    const f = await fisaLucrarii(b.ana, l.id)
    expect(f.bani!.total).toBeGreaterThan(inainte)
    expect(f.mp).toBe(300)
    expect((await pasii(l))[1]!.mp).toBe(300)
    expect(f.bani!.avans).toBe(Math.round(inainte / 2))
    expect(await db.select().from(lucrari)).toHaveLength(1)
  })
  it('un singur act deschis, iar fără schimbări nu pleacă', async () => {
    const l = await comanda()
    const id = await actNou(b.ana, l.id)
    await expect(actNou(b.mara, l.id)).rejects.toThrow('deja un act')
    await expect(of.trimiteOferta(b.ana, id)).rejects.toThrow('nu schimbă nimic')
    await renuntaLaAct(b.ana, id)
    const doi = await actNou(b.ana, l.id)
    expect((await of.incarcaOferta(b.ana, doi)).numar).toMatch(/-A2$/)
    await expect(of.revizuiesteOferta(b.ana, id)).rejects.toThrow('nu se mai poate relua')
  })
  it('condițiile rămân cele semnate', async () => {
    const l = await comanda()
    const id = await actNou(b.ana, l.id)
    const o = await of.incarcaOferta(b.ana, id)
    await expect(of.schimbaConditii(b.ana, id, o.rev, { clientId: b.client.id, moneda: 'EUR', curs: 49000, cotaTvaBp: 1900, preturiCuTva: false } as never)).rejects.toThrow('rămân cele din comanda')
  })
  it('reducerea deja aprobată nu mai cere aprobare, una mai mare da', async () => {
    const id = await oferta([{ ...blat(), reducereBp: 1500 }])
    expect(await of.trimiteOferta(b.ana, id)).toBe('aprobare')
    await of.trimiteOferta(b.mara, id)
    await of.acceptaOferta(b.ana, id)
    const [l] = await db.select().from(lucrari)
    const a = await act(l!, (c) => cuLinie(c, decupaj))
    expect(await of.trimiteOferta(b.ana, a)).toBe('trimisa')
    await of.refuzaOferta(b.ana, a, 'Nu mai vrea')
    const doi = await act(l!, (c) => cuLinie(c, decupaj), { discountBp: 1000 })
    expect(await of.trimiteOferta(b.ana, doi)).toBe('aprobare')
  })
  it('nu se numără ca ofertă câștigată și apare cu diferența de valoare cât e deschis', async () => {
    const l = await comanda()
    const id = await act(l, (c) => cuLinie(c, decupaj))
    await of.trimiteOferta(b.ana, id)
    const rândul = (await listaOferte(b.ana)).find((o) => o.id === id)!
    expect(rândul.totalBani).toBeGreaterThan(0)
    expect(rândul.totalBani).toBeLessThan(28000 * 1.3)
    await of.acceptaOferta(b.ana, id)
    expect((await listaOferte(b.ana)).map((o) => o.id)).not.toContain(id)
    expect((await panouAzi(b.mara)).agenti).toMatchObject([{ nume: 'Ana', decise: 1 }])
  })
  it('piesa schimbată își pierde bifa, celelalte nu', async () => {
    const l = await comanda()
    const [, taiere] = await programata(l)
    const chei = (await sa.fisaSarcinii(b.relu, taiere!.id)).chei
    for (const c of chei) await sa.bifeaza(b.relu, taiere!.id, c, true)
    const id = await act(l, (c) => ({ pachete: c.pachete.map((p) => ({ ...p, linii: p.linii.map((x) => ({ ...x, piese: x.piese.map((y, i) => (i ? y : { ...y, lungimeMm: 2100 })) })) })) }))
    await of.trimiteOferta(b.ana, id)
    await of.acceptaOferta(b.ana, id)
    expect((await pasii(l))[1]!.bifate).toEqual([chei[1]])
  })
  it('materialul scos din comandă își eliberează plăcile rezervate pe lucrare', async () => {
    const l = await comanda()
    const [cod] = await st.adaugaInStoc(b.gelu, { variantaId: b.varianta.id, fel: 'placa', lungimeMm: 3000, latimeMm: 1800, bucati: 1, depozitId: b.oradea.id, raft: '', lot: '', defecte: '', costMpBani: null, consignatie: false, furnizorId: null })
    await st.rezerva(b.ana, cod!, { ofertaId: l.ofertaId, panaLa: adaugaZile(azi(), 7) })
    const id = await act(l, () => corpCu(decupaj))
    await expect(st.rezerva(b.ana, cod!, { ofertaId: id, panaLa: adaugaZile(azi(), 7) })).rejects.toThrow('nu pe actul')
    await of.trimiteOferta(b.ana, id)
    await of.acceptaOferta(b.ana, id)
    expect((await st.fisaPlaca(b.ana, cod!)).rezervari).toHaveLength(0)
  })
  it('actul trimis nu se mai semnează după anularea lucrării', async () => {
    const l = await comanda()
    const id = await act(l, (c) => cuLinie(c, decupaj))
    await of.trimiteOferta(b.ana, id)
    const [o] = await db.select().from(oferte).where(eq(oferte.id, id))
    await expect(anuleazaLucrarea(b.ana, l.id, ' ')).rejects.toThrow('de ce')
    await anuleazaLucrarea(b.ana, l.id, 'Clientul a renunțat')
    await expect(of.semneazaOferta(o!.cheie, 1, { nume: 'Ion', semnatura: SEMN, alegeri: {} })).rejects.toThrow()
    await expect(of.revizuiesteOferta(b.ana, id)).rejects.toThrow('nu se mai poate relua')
    await expect(actNou(b.ana, l.id)).rejects.toThrow('anulată')
  })
})

describe('programul', () => {
  it('pune pașii înapoi de la montaj, cu echipa și ora pe montaj', async () => {
    const l = await comanda()
    const s = await programata(l)
    expect(s.map((x) => x.dela)).toEqual([peste(6), peste(9), peste(10)])
    expect(s[2]).toMatchObject({ ora: '09:00', oraPana: '12:00' })
    await expect(programata(l)).rejects.toThrow('deja un program')
  })
  it('spune prima zi posibilă, iar înghesuit pornește totul de azi', async () => {
    const l = await comanda()
    await expect(programata(l, peste(1))).rejects.toThrow('Prima zi posibilă')
    expect((await pr.previzualizare(b.ana, l.id, fluxId, null)).montaj).toBe(peste(4))
    const s = await programata(l, peste(1), { inghesuit: true })
    for (const x of s) { expect(x.dela >= azi()).toBe(true); expect(x.panaLa <= peste(1)).toBe(true); expect(x.panaLa >= x.dela).toBe(true) }
  })
  it('ziua blocată se sare la calcul și se refuză de mână; sâmbăta se poate', async () => {
    const l = await comanda()
    await db.insert(zileBlocate).values({ zi: peste(9), motiv: 'Inventar' })
    const s = await programata(l)
    expect(s[1]!.dela).toBe(peste(8))
    await expect(pr.mutaMontajul(b.ana, l.id, peste(9), false)).rejects.toThrow('blocată: Inventar')
    let sambata = adaugaZile(azi(), 14)
    while (new Date(sambata).getUTCDay() !== 6) sambata = adaugaZile(sambata, 1)
    await pr.mutaMontajul(b.ana, l.id, sambata, false)
    expect((await pasii(l))[2]).toMatchObject({ dela: sambata, panaLa: sambata })
  })
  it('suprafața mare ține mai multe zile pe utilaj, iar lucrarea fără piese ține cât scrie în flux', async () => {
    const [m] = await db.insert(utilaje).values({ nume: 'Ferăstrău', mpPeZi: 100 }).returning()
    await db.update(fluxuri).set({ pasi: q`jsonb_set(pasi, '{1,utilajId}', to_jsonb(${m!.id}::text))` })
    expect((await programata(await comanda()))[1]).toMatchObject({ zile: 3, mp: 240, utilajId: m!.id, dela: peste(7), panaLa: peste(9) })
    expect((await programata(await comanda([decupaj])))[1]).toMatchObject({ zile: 1, mp: 0 })
  })
  it('mutarea montajului nu atinge pașii începuți și anulează confirmarea clientului', async () => {
    const l = await comanda()
    const s = await programata(l)
    await sa.incepe(b.sorin, s[0]!.id)
    await sa.raspundeVizitei(l.cheie, s[2]!.id, { dela: s[2]!.dela, ora: '09:00' }, 'confirmata', '')
    await pr.mutaMontajul(b.ana, l.id, peste(15), false)
    const n = await pasii(l)
    expect(n.map((x) => x.dela)).toEqual([s[0]!.dela, peste(14), peste(15)])
    expect(n[2]!.confirmare).toBe('')
  })
  it('sarcina trasă în altă zi se mută singură', async () => {
    const l = await comanda()
    const s = await programata(l)
    await pr.mutaSarcina(b.ana, s[1]!.id, { dela: peste(8), om: { dinId: null, inId: b.relu.id } })
    expect((await pasii(l)).map((x) => x.dela)).toEqual([s[0]!.dela, peste(8), s[2]!.dela])
    await expect(pr.mutaSarcina(b.dan, s[1]!.id, { dela: peste(7) })).rejects.toThrow()
    await expect(pr.mutaSarcina(b.ana, s[1]!.id, { dela: adaugaZile(azi(), -1) })).rejects.toThrow('de azi înainte')
  })
  it('sarcina adăugată intră în ordinea zilelor, iar montajul nu se poate șterge', async () => {
    const l = await comanda()
    const s = await programata(l)
    const date = { nume: 'Lustruire', dela: peste(9), zile: 1, ora: '', oraPana: '', utilajId: null, oameni: [], note: '' }
    const id = await pr.adaugaSarcina(b.ana, l.id, 'atelier', date)
    expect((await pasii(l)).map((x) => x.nume)).toEqual(['Măsurare', 'Tăiere', 'Lustruire', 'Montaj'])
    await pr.salveazaSarcina(b.ana, id, { ...date, zile: 2, oameni: [b.relu.id] })
    await expect(pr.salveazaSarcina(b.ana, id, { ...date, ora: '12:00', oraPana: '09:00' })).rejects.toThrow('înaintea')
    await pr.stergeSarcina(b.ana, id)
    await expect(pr.stergeSarcina(b.ana, s[2]!.id)).rejects.toThrow('semnează clientul')
  })
  it('săptămâna ascunde vânzătorului lucrările altora, dar arată că locul e ocupat', async () => {
    const s = await programata(await comanda())
    const ana = await pr.saptamana(b.ana, s[2]!.dela)
    expect(ana.sarcini.find((x) => x.nume === 'Montaj')).toMatchObject({ client: 'Casa Exemplu SRL', conduce: true, oameni: [{ nume: 'Sorin' }] })
    const dan = await pr.saptamana(b.dan, s[2]!.dela)
    expect(dan.sarcini).toHaveLength(ana.sarcini.length)
    expect(JSON.stringify(dan.sarcini)).not.toContain('Casa Exemplu')
    expect((await pr.saptamana(b.ana, 'prostii')).zile.length).toBeGreaterThanOrEqual(6)
  })
  it('blocarea spune câte sarcini cad în perioadă', async () => {
    const s = await programata(await comanda())
    expect(await pr.blocheaza(b.mara, s[2]!.dela, s[2]!.dela, 'Concediu')).toBe(1)
    await expect(pr.blocheaza(b.ana, s[2]!.dela, '', '')).rejects.toThrow('Nu ai dreptul')
  })
  it('un singur flux implicit și mereu cu montaj', async () => {
    const admin = { ...b.mara, rol: 'admin' as const }
    const pas = { ...PAS, nume: 'Montaj', fel: 'montaj' as const, zile: 1 }
    await expect(pr.salveazaFlux(admin, null, { nume: 'X', implicit: false, activ: true, pasi: [{ ...pas, fel: 'atelier' }] })).rejects.toThrow('pas de montaj')
    await pr.salveazaFlux(admin, null, { nume: 'Nou', implicit: true, activ: true, pasi: [pas] })
    expect((await pr.listaFluxuri()).filter((f) => f.implicit).map((f) => f.nume)).toEqual(['Nou'])
    await expect(pr.salveazaFlux(admin, (await pr.listaFluxuri()).find((f) => f.implicit)!.id, { nume: 'Nou', implicit: false, activ: true, pasi: [pas] })).rejects.toThrow('implicit')
  })
})

describe('lucrul la sarcini', () => {
  it('un om are un singur cronometru, iar doi oameni pot lucra împreună', async () => {
    const s = await programata(await comanda())
    await sa.incepe(b.relu, s[1]!.id)
    await Promise.all([sa.incepe(b.gelu, s[1]!.id), sa.incepe(b.gelu, s[1]!.id)])
    await sa.incepe(b.gelu, s[0]!.id)
    const p = await db.select().from(pontaje)
    expect(p.filter((x) => !x.sfarsitLa)).toHaveLength(2)
    expect(p).toHaveLength(3)
    expect((await pasii({ id: s[0]!.lucrareId }))[1]!.stare).toBe('inceputa')
  })
  it('cronometrul uitat de ieri se oprește la zece ore', async () => {
    const s = await programata(await comanda())
    await sa.incepe(b.relu, s[1]!.id)
    await db.update(pontaje).set({ inceputLa: new Date(Date.now() - 20 * 3_600_000) })
    const f = await sa.fisaSarcinii(b.relu, s[1]!.id)
    expect(sa.orePeOm(f.sarcina.pontaje)).toMatchObject([{ secunde: 36000, deschis: false }])
    await sa.incepe(b.relu, s[1]!.id)
    const p = await db.select().from(pontaje).orderBy(pontaje.inceputLa)
    expect(p).toHaveLength(2)
    expect(p[0]!.sfarsitLa!.getTime() - p[0]!.inceputLa.getTime()).toBe(36_000_000)
  })
  it('fiecare lucrează la treaba lui', async () => {
    const s = await programata(await comanda())
    await expect(sa.incepe(b.relu, s[2]!.id)).rejects.toThrow('altui coleg')
    await expect(sa.incepe(b.sorin, s[1]!.id)).rejects.toThrow('altui coleg')
    await sa.incepe(b.sorin, s[0]!.id)
    await expect(sa.incepe(b.dan, s[0]!.id)).rejects.toThrow('nu ai acces')
    expect((await sa.sarcinileMele(b.relu, adaugaZile(azi(), 60))).map((x) => x.nume)).toEqual(['Tăiere'])
    expect((await sa.sarcinileMele(b.mara, adaugaZile(azi(), 60)))).toEqual([])
  })
  it('predarea cere semnătura sau motivul, încheie lucrarea și eliberează plăcile', async () => {
    const l = await comanda()
    const s = await programata(l)
    const [cod] = await st.adaugaInStoc(b.gelu, { variantaId: b.varianta.id, fel: 'placa', lungimeMm: 3000, latimeMm: 1800, bucati: 1, depozitId: b.oradea.id, raft: '', lot: '', defecte: '', costMpBani: null, consignatie: false, furnizorId: null })
    await st.rezerva(b.ana, cod!, { ofertaId: l.ofertaId, panaLa: adaugaZile(azi(), 7) })
    await sa.incepe(b.sorin, s[2]!.id)
    await expect(sa.gata(b.sorin, s[2]!.id)).rejects.toThrow('semnătura clientului')
    const d = { nume: 'Ion Pop', semnatura: null, observatii: 'Fără zgârieturi', motivFaraSemnatura: '' }
    await expect(sa.preda(b.sorin, s[2]!.id, d)).rejects.toThrow('de ce nu a semnat')
    await expect(sa.preda(b.sorin, s[1]!.id, { ...d, semnatura: SEMN })).rejects.toThrow()
    await sa.preda(b.sorin, s[2]!.id, { ...d, semnatura: SEMN })
    await expect(sa.preda(b.sorin, s[2]!.id, { ...d, semnatura: SEMN })).rejects.toThrow('încheiată')
    expect(await rand(l.id)).toMatchObject({ stare: 'terminata' })
    expect((await pasii(l)).every((x) => x.stare === 'gata')).toBe(true)
    expect(await db.select().from(pontaje).where(q`sfarsit_la is null`)).toHaveLength(0)
    expect((await st.fisaPlaca(b.ana, cod!)).rezervari).toHaveLength(0)
    const pv = await sa.procesulVerbal({ cheie: l.cheie })
    expect(pv).toMatchObject({ nume: 'Ion Pop', observatii: 'Fără zgârieturi', predatDe: 'Sorin' })
    expect(JSON.stringify(pv)).not.toMatch(/Bani"/)
    await expect(st.rezerva(b.ana, cod!, { ofertaId: l.ofertaId, panaLa: adaugaZile(azi(), 7) })).rejects.toThrow('încheiată')
    await noteazaIncasarea(b.ana, l.id, { data: azi(), bani: 100, moneda: 'RON', mod: 'card', document: '' })
  })
  it('nu se predă cât timp un act așteaptă semnătura', async () => {
    const l = await comanda()
    const s = await programata(l)
    const id = await act(l, (c) => cuLinie(c, decupaj))
    await of.trimiteOferta(b.ana, id)
    const d = { nume: 'Ion', semnatura: SEMN, observatii: '', motivFaraSemnatura: '' }
    await expect(sa.preda(b.sorin, s[2]!.id, d)).rejects.toThrow('Actul adițional 1')
    await renuntaLaAct(b.ana, id)
    await sa.preda(b.sorin, s[2]!.id, d)
  })
  it('clientul confirmă ziua văzută sau cere alta', async () => {
    const l = await comanda()
    const s = await programata(l)
    expect((await sa.vizitaPublica(l.cheie)).urmatoarea).toMatchObject({ nume: 'Măsurare' })
    await expect(sa.raspundeVizitei(l.cheie, s[0]!.id, { dela: peste(1), ora: '' }, 'confirmata', '')).rejects.toThrow('s-a schimbat')
    await expect(sa.raspundeVizitei(l.cheie, s[0]!.id, { dela: s[0]!.dela, ora: '' }, 'alta_zi', '')).rejects.toThrow('când v-ar fi bine')
    await sa.raspundeVizitei(l.cheie, s[0]!.id, { dela: s[0]!.dela, ora: '' }, 'alta_zi', 'Joi după 14')
    expect(await sa.deRezolvat(b.ana)).toMatchObject([{ nume: 'Măsurare', mesaj: 'Joi după 14' }])
    expect(await sa.deRezolvat(b.sorin)).toEqual([])
    await expect(sa.vizitaPublica('x'.repeat(32))).rejects.toThrow('nu există')
    expect(JSON.stringify(await sa.vizitaPublica(l.cheie))).not.toMatch(/Bani|cheie/)
  })
  it('traseul pornește de la depozit și ține ordinea orelor', async () => {
    const l = await comanda()
    const s = await programata(l)
    await salveazaLucrarea(b.ana, l.id, { adresa: 'A', contact: '', telefon: '', note: '', depozitId: b.oradea.id, harta: '47.1000, 21.9000', avansBp: 0 })
    const t = await sa.traseu(b.sorin, s[2]!.dela)
    expect(t.opriri).toMatchObject([{ client: 'Casa Exemplu SRL', ora: '09:00' }])
    expect(t.harta).toContain('destination=47.1%2C21.9')
    await expect(sa.traseu(b.sorin, s[2]!.dela, b.relu.id)).rejects.toThrow('Nu ai dreptul')
  })
})

describe('consumul de piatră', () => {
  it('scade resturile și placa adusă înapoi', async () => {
    const l = await comanda()
    const intra = () => st.adaugaInStoc(b.gelu, { variantaId: b.varianta.id, fel: 'placa', lungimeMm: 2000, latimeMm: 1000, bucati: 1, depozitId: b.oradea.id, raft: '', lot: '', defecte: '', costMpBani: null, consignatie: false, furnizorId: null })
    const [[a], [c]] = [await intra(), await intra()]
    await st.taie(b.relu, a!, { ofertaId: l.ofertaId, resturi: [{ lungimeMm: 500, latimeMm: 1000, bucati: 1, raft: '' }] })
    await st.scoate(b.relu, c!, { fel: 'consum', ofertaId: l.ofertaId, motiv: '' })
    expect((await fisaLucrarii(b.relu, l.id)).consum).toMatchObject([{ mp: 350, taiate: [{ cod: a }, { cod: c }], costBani: null }])
    await st.readu(b.gelu, c!)
    expect((await fisaLucrarii(b.relu, l.id)).consum).toMatchObject([{ mp: 150, taiate: [{ cod: a }] }])
    await expect(st.taie(b.sorin, c!, { ofertaId: l.ofertaId, resturi: [] })).rejects.toThrow('Nu ai dreptul')
  })
})
