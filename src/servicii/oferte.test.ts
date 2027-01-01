import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { db, oferte, oferteVersiuni, preturi, sql } from '@/db'
import { adaugaZile, azi } from '@/lib/data'
import { pachetNou } from '@/lib/oferta/tipuri'
import { bazaDeProba, corpCu } from './proba'
import * as s from './oferte'

let b: Awaited<ReturnType<typeof bazaDeProba>>
beforeEach(async () => { b = await bazaDeProba() })
afterAll(() => sql.end())

const SEMN = 'data:image/png;base64,iVBORw0KGgo='
const nouaOferta = async (u = b.ana) => s.incarcaOferta(u, await s.creeazaOferta(u, { clientId: b.client.id, titlu: 'Scară vilă' }))
const granit = (cant = 1000, pretBani = 36000) => ({ variantaId: b.varianta.id, unitate: 'MP' as const, cant, pretBani })
const salveaza = (u: typeof b.ana, o: { id: string; rev: number }, corp: unknown, alte = {}) =>
  s.salveazaOferta(u, o.id, o.rev, { titlu: 'Scară vilă', santier: '', note: '', valabilaPana: adaugaZile(azi(), 7), discountBp: 0, corp, ...alte })
const trimisa = async () => {
  const o = await nouaOferta()
  await salveaza(b.ana, o, corpCu(granit()))
  await s.trimiteOferta(b.ana, o.id)
  return s.incarcaOferta(b.ana, o.id)
}

describe('creare și salvare', () => {
  it('numerotează ofertele la rând, pe an', async () => {
    const an = azi().slice(0, 4)
    const numere = await Promise.all([1, 2, 3].map(() => nouaOferta()))
    expect(numere.map((o) => o.numar).sort()).toEqual([1, 2, 3].map((n) => `OF-${an}-000${n}`))
  })
  it('ține minte prețul de listă și costul din catalog, orice ar trimite browserul', async () => {
    const o = await nouaOferta()
    await salveaza(b.ana, o, corpCu({ ...granit(), pretBani: 35000, pretListaBani: 1, costBani: 1 }))
    const [rand] = await db.select().from(oferte).where(eq(oferte.id, o.id))
    expect(rand!.corp.pachete[0]!.linii[0]).toMatchObject({ pretBani: 35000, pretListaBani: 36000, costBani: 20000 })
    expect(rand!.faraTvaBani).toBe(350000)
  })
  it('nu trimite costul către vânzător, dar îl arată managerului', async () => {
    const o = await nouaOferta()
    await salveaza(b.ana, o, corpCu(granit()))
    expect((await s.incarcaOferta(b.ana, o.id)).corp.pachete[0]!.linii[0]!.costBani).toBeNull()
    expect((await s.incarcaOferta(b.mara, o.id)).corp.pachete[0]!.linii[0]!.costBani).toBe(20000)
    expect(JSON.stringify(await s.catalogOferta(b.ana, o.id))).not.toContain('20000')
  })
  it('refuză a doua salvare când doi oameni lucrează pe aceeași ofertă', async () => {
    const o = await nouaOferta()
    await salveaza(b.ana, o, corpCu(granit(1000)))
    await expect(salveaza(b.mara, o, corpCu(granit(9900)))).rejects.toThrow(/modificată între timp/)
    expect((await s.incarcaOferta(b.ana, o.id)).corp.pachete[0]!.linii[0]!.cant).toBe(1000)
  })
  it('ascunde oferta altui vânzător', async () => {
    const o = await nouaOferta(b.ana)
    await expect(s.incarcaOferta(b.dan, o.id)).rejects.toThrow(/nu există/)
    await expect(s.documentIntern(b.dan, o.id)).rejects.toThrow(/nu există/)
    await expect(s.fisierSaga(b.dan, o.id)).rejects.toThrow(/nu există/)
    await expect(s.incarcaOferta(b.ana, 'nu-e-uuid')).rejects.toThrow(/nu există/)
  })
  it('trece oferta în euro și păstrează reducerea făcută de mână', async () => {
    const o = await nouaOferta()
    await salveaza(b.ana, o, corpCu(granit(1000, 36000), granit(1000, 18000)))
    const dupa = await s.incarcaOferta(b.ana, o.id)
    await s.schimbaConditii(b.ana, o.id, dupa.rev, { moneda: 'EUR', curs: 50000, preturiCuTva: false, cotaTvaBp: 2100 })
    const linii = (await s.incarcaOferta(b.ana, o.id)).corp.pachete[0]!.linii
    expect(linii.map((l) => l.pretBani)).toEqual([7200, 3600])
  })
})

describe('trimitere', () => {
  it('cere aprobare peste limita vânzătorului, iar managerul trimite', async () => {
    const o = await nouaOferta()
    await salveaza(b.ana, o, corpCu(granit()), { discountBp: 600 })
    expect(await s.trimiteOferta(b.ana, o.id)).toBe('aprobare')
    await expect(s.trimiteOferta(b.ana, o.id)).rejects.toThrow(/aprobare/)
    expect(await s.trimiteOferta(b.mara, o.id)).toBe('trimisa')
  })
  it('nu trimite o ofertă goală sau expirată', async () => {
    const o = await nouaOferta()
    await expect(s.trimiteOferta(b.ana, o.id)).rejects.toThrow(/nicio linie/)
    await salveaza(b.ana, o, corpCu(granit()), { valabilaPana: adaugaZile(azi(), -1) })
    await expect(s.trimiteOferta(b.ana, o.id)).rejects.toThrow(/valabil/)
  })
  it('îngheață oferta: un preț nou în catalog nu o schimbă', async () => {
    const o = await trimisa()
    await db.update(preturi).set({ bani: 99900 })
    const d = await s.documentPublic(o.cheie)
    expect(d.document.corp.pachete[0]!.linii[0]!.pretBani).toBe(36000)
    await expect(salveaza(b.ana, o, corpCu(granit(1)))).rejects.toThrow(/blocată/)
  })
  it('nu lasă costuri în documentul clientului', async () => {
    const o = await trimisa()
    const text = JSON.stringify((await s.documentPublic(o.cheie)).document)
    expect(text).not.toContain('20000')
    expect(text).toContain('"costBani":null')
  })
})

describe('semnare', () => {
  it('acceptă oferta și păstrează varianta aleasă de client', async () => {
    const o = await nouaOferta()
    const pachete = [
      { ...pachetNou('Granit'), alegere: 'Blat', selectat: true, linii: corpCu(granit(1000)).pachete[0]!.linii },
      { ...pachetNou('Cuarț'), alegere: 'Blat', selectat: false, linii: corpCu({ cant: 100, pretBani: 500000 }).pachete[0]!.linii },
    ]
    await salveaza(b.ana, o, { pachete })
    await s.trimiteOferta(b.ana, o.id)
    await s.semneazaOferta(o.cheie, 1, { nume: 'Ion Exemplu', semnatura: SEMN, alegeri: { Blat: pachete[1]!.id } })
    const dupa = await s.incarcaOferta(b.ana, o.id)
    expect(dupa).toMatchObject({ stare: 'acceptata', faraTvaBani: 500000, totalBani: 605000 })
    const [v] = await db.select().from(oferteVersiuni)
    expect(v).toMatchObject({ semnatDe: 'Ion Exemplu' })
    expect(v!.document.corp.pachete.map((p) => p.selectat)).toEqual([false, true])
  })
  it('refuză o ofertă expirată, revizuită sau deja semnată', async () => {
    const date = { nume: 'Ion', semnatura: SEMN, alegeri: {} }
    const o = await trimisa()
    await db.update(oferte).set({ valabilaPana: adaugaZile(azi(), -1) })
    await expect(s.semneazaOferta(o.cheie, 1, date)).rejects.toThrow(/expirat/)
    await db.update(oferte).set({ valabilaPana: adaugaZile(azi(), 3) })
    await s.revizuiesteOferta(b.ana, o.id)
    await expect(s.semneazaOferta(o.cheie, 1, date)).rejects.toThrow(/actualiz/)
    await s.trimiteOferta(b.ana, o.id)
    await expect(s.semneazaOferta(o.cheie, 1, date)).rejects.toThrow(/actualiz/)
    await s.semneazaOferta(o.cheie, 2, date)
    await expect(s.semneazaOferta(o.cheie, 2, date)).rejects.toThrow(/deja/)
  })
  it('cere nume și semnătură', async () => {
    const o = await trimisa()
    await expect(s.semneazaOferta(o.cheie, 1, { nume: ' ', semnatura: SEMN, alegeri: {} })).rejects.toThrow(/numele/)
    await expect(s.semneazaOferta(o.cheie, 1, { nume: 'Ion', semnatura: 'x', alegeri: {} })).rejects.toThrow(/Semnează/)
  })
})

describe('Saga', () => {
  it('dă totaluri egale cu oferta, chiar cu discount și TVA inclus', async () => {
    const o = await nouaOferta()
    await s.schimbaConditii(b.ana, o.id, o.rev, { moneda: 'RON', curs: 50000, preturiCuTva: true, cotaTvaBp: 2100 })
    const r = await s.incarcaOferta(b.ana, o.id)
    await salveaza(b.ana, r, corpCu(granit(333, 43560), { cant: 700, pretBani: 1999, descriere: 'Montaj' }), { discountBp: 333 })
    await s.trimiteOferta(b.ana, o.id)
    await expect(s.fisierSaga(b.ana, o.id)).rejects.toThrow(/acceptat/)
    await s.semneazaOferta(o.cheie, 1, { nume: 'Ion', semnatura: SEMN, alegeri: {} })
    const { xml, numeFisier } = await s.fisierSaga(b.ana, o.id)
    const suma = (t: string) => [...xml.matchAll(new RegExp(`<${t}>(-?[\\d.]+)</${t}>`, 'g'))].reduce((a, m) => a + Math.round(Number(m[1]) * 100), 0)
    const final = await s.incarcaOferta(b.ana, o.id)
    expect(suma('Valoare')).toBe(final.faraTvaBani)
    expect(suma('Valoare') + suma('TVA')).toBe(final.totalBani)
    expect(xml).toContain('<CodArticolFurnizor>GR-20</CodArticolFurnizor>')
    expect(numeFisier).toMatch(/^F_12345678_PROBA-OF-/)
  })
})
