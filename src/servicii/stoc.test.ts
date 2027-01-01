import { sql as q } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { db, oferte, rezervari, variante } from '@/db'
import { adaugaZile, azi } from '@/lib/data'
import { pachetNou, linieNoua } from '@/lib/oferta/tipuri'
import { fisaComanda, incheieComanda, listaComenzi, receptioneaza, salveazaComanda, salveazaCosturi, trimiteComanda } from './achizitii'
import { fisaProdus } from './catalog'
import { confirmaLipsa, fisaInventar, gasita, inchideInventar, pornesteInventar } from './inventar'
import { acceptaOferta, creeazaOferta, refuzaOferta, salveazaOferta, trimiteOferta } from './oferte'
import { bazaDeProba } from './proba'
import { adaugaInStoc, corecteaza, elibereaza, fisaPlaca, inDrum, listaStoc, muta, piatraOfertei, readu, rezerva, scoate, stocLiber, taie } from './stoc'

let b: Awaited<ReturnType<typeof bazaDeProba>>
beforeEach(async () => { b = await bazaDeProba() })
const maine = () => adaugaZile(azi(), 1)
const intra = (alte: Partial<Parameters<typeof adaugaInStoc>[1]> = {}) => adaugaInStoc(b.mara, {
  variantaId: b.varianta.id, fel: 'placa', lungimeMm: 3000, latimeMm: 2000, bucati: 1, depozitId: b.oradea.id, raft: 'A1', lot: '', defecte: '', costMpBani: 20000, consignatie: false, furnizorId: null, ...alte,
})
const oferta = async (u = b.ana) => creeazaOferta(u, { clientId: b.client.id, titlu: 'Blat' })
/** Registrul și stocul trebuie să spună același lucru, în fiecare depozit. */
async function registruEgalCuStocul() {
  const r = await db.execute(q`
    with reg as (select d, sum(s * bucati) b, sum(s * mm2) m from (
      select in_depozit_id d, 1 s, bucati, mm2 from miscari where in_depozit_id is not null union all select din_depozit_id, -1, bucati, mm2 from miscari where din_depozit_id is not null) x group by d),
    st as (select depozit_id d, sum(bucati) b, sum(bucati::bigint * lungime_mm * latime_mm) m from placi where stare = 'stoc' group by 1)
    select * from reg full join st using (d) where coalesce(reg.b, 0) <> coalesce(st.b, 0) or coalesce(reg.m, 0) <> coalesce(st.m, 0)`)
  expect([...r]).toEqual([])
}

describe('intrări și drepturi', () => {
  it('fiecare placă are codul ei, iar dalele stau pe un singur palet', async () => {
    expect(await intra({ bucati: 3 })).toEqual(['P-0001', 'P-0002', 'P-0003'])
    expect(await intra({ fel: 'dale', lungimeMm: 600, latimeMm: 300, bucati: 120 })).toEqual(['D-0001'])
    expect((await stocLiber()).get(b.varianta.id)).toEqual({ mp: 1800 + 2160, bucati: 123 })
    await registruEgalCuStocul()
  })
  it('vânzătorul nu schimbă stocul și nu vede costul', async () => {
    await intra()
    await expect(adaugaInStoc(b.ana, {} as never)).rejects.toThrow('Nu ai dreptul')
    await expect(muta(b.ana, 'P-0001', b.arad.id, '')).rejects.toThrow('Nu ai dreptul')
    expect((await listaStoc(b.ana))[0]!.costMpBani).toBeNull()
    expect((await fisaPlaca(b.ana, 'P-0001')).costMpBani).toBeNull()
    expect((await fisaPlaca(b.mara, 'p1')).costMpBani).toBe(20000)
  })
  it('gestionarul mută și taie, dar costul scris de el nu se ia în seamă și nici nu îl vede', async () => {
    await intra()
    await corecteaza(b.gelu, 'P-0001', { lungimeMm: 2990, latimeMm: 2000, bucati: 1, lot: 'B7', defecte: 'colț ciobit', costMpBani: 1 })
    expect((await fisaPlaca(b.gelu, 'P-0001')).costMpBani).toBeNull()
    expect(await fisaPlaca(b.mara, 'P-0001')).toMatchObject({ costMpBani: 20000, defecte: 'colț ciobit', lungimeMm: 2990 })
    await expect(creeazaOferta(b.gelu, { clientId: b.client.id, titlu: 'x' })).rejects.toThrow('Nu ai dreptul')
    await registruEgalCuStocul()
  })
  it('caută după dimensiunea de care e nevoie', async () => {
    await intra(); await intra({ fel: 'rest', lungimeMm: 900, latimeMm: 600 })
    expect((await listaStoc(b.ana, { lungimeMm: 550, latimeMm: 850 })).map((p) => p.cod)).toEqual(['P-0001', 'R-0001'])
    expect((await listaStoc(b.ana, { lungimeMm: 700, latimeMm: 850 })).map((p) => p.cod)).toEqual(['P-0001'])
  })
})

describe('rezervări', () => {
  it('două rezervări în același timp: reușește una singură', async () => {
    await intra()
    const [o1, o2] = [await oferta(b.ana), await oferta(b.dan)]
    const r = await Promise.allSettled([rezerva(b.ana, 'P-0001', { ofertaId: o1, panaLa: maine() }), rezerva(b.dan, 'P-0001', { ofertaId: o2, panaLa: maine() })])
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1)
    expect((r.find((x) => x.status === 'rejected') as PromiseRejectedResult).reason.message).toMatch(/este deja rezervată pentru Casa Exemplu SRL/)
  })
  it('expiră singură, dar nu și după ce oferta e acceptată', async () => {
    await intra()
    const o = await oferta()
    await rezerva(b.ana, 'P-0001', { ofertaId: o, panaLa: azi() })
    await db.update(rezervari).set({ panaLa: adaugaZile(azi(), -1) })
    expect((await fisaPlaca(b.ana, 'P-0001')).libere).toBe(1)
    await db.update(oferte).set({ stare: 'acceptata' })
    expect((await fisaPlaca(b.ana, 'P-0001')).libere).toBe(0)
  })
  it('din dale se rezervă o parte, cât mai este', async () => {
    await intra({ fel: 'dale', lungimeMm: 600, latimeMm: 300, bucati: 100 })
    await rezerva(b.ana, 'D-0001', { clientId: b.client.id, panaLa: maine(), bucati: 70 })
    await expect(rezerva(b.dan, 'D-0001', { clientId: b.client.id, panaLa: maine(), bucati: 40 })).rejects.toThrow('Mai sunt libere 30')
    await expect(scoate(b.mara, 'D-0001', { fel: 'consum', bucati: 40, motiv: '' })).rejects.toThrow('este rezervată')
    await scoate(b.mara, 'D-0001', { fel: 'consum', bucati: 30, motiv: '' })
    expect(await fisaPlaca(b.ana, 'D-0001')).toMatchObject({ bucati: 70, libere: 0, stare: 'stoc' })
    await registruEgalCuStocul()
  })
  it('colegul nu poate elibera rezervarea altuia, managerul da', async () => {
    await intra()
    await rezerva(b.ana, 'P-0001', { clientId: b.client.id, panaLa: maine() })
    const [r] = (await fisaPlaca(b.ana, 'P-0001')).rezervari
    await expect(elibereaza(b.dan, r!.id)).rejects.toThrow('altui coleg')
    await elibereaza(b.mara, r!.id)
    expect((await fisaPlaca(b.ana, 'P-0001')).libere).toBe(1)
  })
  it('refuzul eliberează tot; acceptarea păstrează doar piatra aleasă', async () => {
    const [v2] = await db.insert(variante).values({ produsId: b.produs.id, grosimeMm: 30, finisaj: 'lustruit' }).returning()
    await intra(); await intra({ variantaId: v2!.id })
    const linie = (variantaId: string) => ({ ...linieNoua(), variantaId, descriere: 'Blat', unitate: 'MP' as const, cant: 200, pretBani: 40000 })
    const facut = async () => {
      const o = await oferta()
      await salveazaOferta(b.ana, o, 1, { titlu: 'Blat', santier: '', note: '', valabilaPana: maine(), discountBp: 0, corp: { pachete: [
        { ...pachetNou('A'), alegere: 'Piatra', selectat: true, linii: [linie(b.varianta.id)] }, { ...pachetNou('B'), alegere: 'Piatra', selectat: false, linii: [linie(v2!.id)] }] } })
      await rezerva(b.ana, 'P-0001', { ofertaId: o, panaLa: maine() }); await rezerva(b.ana, 'P-0002', { ofertaId: o, panaLa: maine() })
      await trimiteOferta(b.ana, o)
      return o
    }
    const o = await facut()
    expect((await piatraOfertei((await db.select().from(oferte))[0]!)).map((x) => [x.necesar, x.rezervat, x.liber])).toEqual([[200, 600, 0], [200, 600, 0]])
    await refuzaOferta(b.ana, o, 'preț')
    expect((await listaStoc(b.ana, { doar: 'libere' })).length).toBe(2)
    await acceptaOferta(b.ana, await facut())
    expect((await listaStoc(b.ana, { doar: 'rezervate' })).map((p) => p.cod)).toEqual(['P-0001'])
  })
})

describe('tăiere și ieșiri', () => {
  it('placa iese, resturile intră cu cod propriu și moștenesc costul', async () => {
    await intra({ lot: 'L9' })
    const o = await oferta()
    await rezerva(b.ana, 'P-0001', { ofertaId: o, panaLa: maine() })
    await expect(taie(b.gelu, 'P-0001', { ofertaId: null, resturi: [] })).rejects.toThrow('este rezervată')
    expect(await taie(b.gelu, 'P-0001', { ofertaId: o, resturi: [{ lungimeMm: 900, latimeMm: 2000, bucati: 1, raft: 'R2' }, { lungimeMm: 400, latimeMm: 600, bucati: 2, raft: '' }] })).toEqual(['R-0001', 'R-0002', 'R-0003'])
    expect(await fisaPlaca(b.mara, 'P-0001')).toMatchObject({ stare: 'consumata', rezervari: [], resturi: [{ cod: 'R-0001' }, { cod: 'R-0002' }, { cod: 'R-0003' }] })
    expect(await fisaPlaca(b.mara, 'R-0002')).toMatchObject({ parinte: 'P-0001', costMpBani: 20000, lot: 'L9', raft: 'A1', fel: 'rest' })
    await expect(readu(b.mara, 'P-0001')).rejects.toThrow('s-au tăiat deja resturi')
    await registruEgalCuStocul()
  })
  it('o ieșire greșită se întoarce în stoc', async () => {
    await intra()
    await expect(scoate(b.gelu, 'P-0001', { fel: 'rebut', motiv: ' ' })).rejects.toThrow('de ce')
    await scoate(b.gelu, 'P-0001', { fel: 'rebut', motiv: 'spartă la descărcat' })
    await expect(scoate(b.gelu, 'P-0001', { fel: 'rebut', motiv: 'iar' })).rejects.toThrow('nu mai este în stoc')
    await registruEgalCuStocul()
    await readu(b.gelu, 'P-0001')
    expect((await fisaPlaca(b.gelu, 'P-0001')).stare).toBe('stoc')
    await registruEgalCuStocul()
  })
})

describe('achiziții', () => {
  const linie = (alte = {}) => ({ id: null, variantaId: b.varianta.id, fel: 'placa' as const, lungimeMm: 3000, latimeMm: 2000, bucati: 4, pretBani: 4000, ...alte })
  const comanda = (linii = [linie()], alte = {}) => salveazaComanda(b.mara, null, { furnizorId: b.furnizor.id, depozitId: b.oradea.id, moneda: 'EUR', curs: 50000, consignatie: false, sosireLa: maine(), note: '', linii, ...alte })
  const sosit = async (id: string, bucati: number, i = 0, alte = {}) => receptioneaza(b.gelu, id, { document: 'AVZ 1', data: azi(), depozitId: b.oradea.id, linii: [{ linieId: (await fisaComanda(b.mara, id)).linii[i]!.id, bucati, lungimeMm: 3000, latimeMm: 2000, raft: '', lot: '', ...alte }] })

  it('recepția în două rânduri, cu alte dimensiuni decât în comandă', async () => {
    const id = await comanda()
    await expect(sosit(id, 1)).rejects.toThrow('Trimite întâi')
    await trimiteComanda(b.mara, id)
    expect((await inDrum()).get(b.varianta.id)![0]!.mp).toBe(2400)
    expect(await sosit(id, 3, 0, { lungimeMm: 2950 })).toHaveLength(3)
    expect((await fisaComanda(b.mara, id)).stare).toBe('partiala')
    await expect(sosit(id, 2)).rejects.toThrow('mai erau de primit 1')
    await sosit(id, 1)
    expect((await fisaComanda(b.mara, id))).toMatchObject({ stare: 'receptionata', receptii: [{ coduri: ['P-0004'] }, { coduri: ['P-0001', 'P-0002', 'P-0003'] }] })
    expect(await fisaPlaca(b.mara, 'P-0001')).toMatchObject({ lungimeMm: 2950, costMpBani: 20000, furnizor: { nume: 'Cava Model' } })
    await registruEgalCuStocul()
  })
  it('transportul aflat mai târziu se împarte și ajunge la resturi și în catalog', async () => {
    const id = await comanda([linie({ bucati: 2 }), linie({ bucati: 2, pretBani: 6000 })])
    await trimiteComanda(b.mara, id)
    await sosit(id, 2, 0); await taie(b.gelu, 'P-0001', { ofertaId: null, resturi: [{ lungimeMm: 1000, latimeMm: 2000, bucati: 1, raft: '' }] })
    await sosit(id, 2, 1)
    const prima = (await fisaComanda(b.mara, id)).receptii[1]!
    await expect(salveazaCosturi(b.gelu, prima.id, { curs: 51000, transportBani: 0, inCatalog: false })).rejects.toThrow('Nu ai dreptul')
    // 12 mp sosiți, 600 lei transport = 50 lei/mp; 40 EUR × 5,1 = 204 lei
    await salveazaCosturi(b.mara, prima.id, { curs: 51000, transportBani: 60000, inCatalog: true })
    const cost = async (c: string) => (await fisaPlaca(b.mara, c)).costMpBani
    expect([await cost('P-0002'), await cost('R-0001'), await cost('P-0003')]).toEqual([25400, 25400, 30000])
    expect((await fisaProdus(b.mara, b.produs.id)).variante[0]!.costBani).toBe(25400)
  })
  it('gestionarul vede comanda fără prețuri, vânzătorul deloc', async () => {
    const id = await comanda()
    expect((await listaComenzi(b.gelu))[0]!.valoareBani).toBeNull()
    expect(await fisaComanda(b.gelu, id)).toMatchObject({ curs: 0, linii: [{ pretBani: 0, valoareBani: null }] })
    await expect(fisaComanda(b.ana, id)).rejects.toThrow('Nu ai dreptul')
    await expect(comanda()).resolves.toBeTruthy()
    await expect(salveazaComanda(b.gelu, null, {} as never)).rejects.toThrow('Nu ai dreptul')
  })
  it('comanda trimisă nu se mai schimbă și se poate închide cu ce a sosit', async () => {
    const id = await comanda()
    await trimiteComanda(b.mara, id)
    await expect(salveazaComanda(b.mara, id, { furnizorId: b.furnizor.id, depozitId: b.oradea.id, moneda: 'EUR', curs: 50000, consignatie: false, sosireLa: null, note: '', linii: [] })).rejects.toThrow('nu se mai schimbă')
    await sosit(id, 1); await incheieComanda(b.mara, id)
    expect((await fisaComanda(b.mara, id)).stare).toBe('receptionata')
    expect((await inDrum()).size).toBe(0)
  })
})

describe('inventar', () => {
  it('mută ce era trecut în alt loc, corectează paleții și lasă lipsa la confirmare', async () => {
    await intra({ bucati: 2 }); await intra({ depozitId: b.arad.id }); await intra({ fel: 'dale', lungimeMm: 600, latimeMm: 300, bucati: 100 }); await intra()
    await scoate(b.gelu, 'P-0004', { fel: 'rebut', motiv: 'spartă' })
    const inv = await pornesteInventar(b.gelu, b.oradea.id)
    expect(await pornesteInventar(b.mara, b.oradea.id)).toBe(inv)
    await intra() // sosită după pornire: nu e lipsă
    expect((await gasita(b.gelu, inv, 'https://erp.exemplu.ro/s/P-0001', { raft: 'B3' })).nota).toBe('noua')
    expect((await gasita(b.gelu, inv, 'P-0001')).nota).toBe('repetata')
    expect((await gasita(b.gelu, inv, 'P-0003')).nota).toBe('alt_depozit')
    expect((await gasita(b.gelu, inv, 'P-0004')).nota).toBe('iesita')
    expect((await gasita(b.gelu, inv, 'D-0001', { bucati: 96 })).numarate).toBe(96)
    await expect(gasita(b.gelu, inv, '5941234567890')).rejects.toThrow('nu este una de-a noastră')
    await expect(gasita(b.gelu, inv, 'P-0999')).rejects.toThrow('nu există')
    expect((await fisaInventar(inv)).lipsa.map((p) => p.cod)).toEqual(['P-0002'])
    expect(await inchideInventar(b.gelu, inv)).toEqual({ gasite: 4, mutate: ['P-0003'], lipsa: ['P-0002'], iesite: ['P-0004'], diferente: [{ cod: 'D-0001', scriptic: 100, gasit: 96 }] })
    expect(await fisaPlaca(b.gelu, 'P-0001')).toMatchObject({ raft: 'B3' })
    expect(await fisaPlaca(b.gelu, 'P-0003')).toMatchObject({ depozit: 'Oradea' })
    expect(await fisaPlaca(b.gelu, 'P-0002')).toMatchObject({ stare: 'stoc' })
    await registruEgalCuStocul()
    await confirmaLipsa(b.gelu, inv, 'P-0002')
    expect(await fisaPlaca(b.gelu, 'P-0002')).toMatchObject({ stare: 'lipsa' })
    expect((await fisaInventar(inv)).ramase).toEqual([])
    await expect(gasita(b.gelu, inv, 'P-0001')).rejects.toThrow('închis')
    await registruEgalCuStocul()
  })
})
