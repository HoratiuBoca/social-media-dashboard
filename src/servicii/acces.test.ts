import { afterAll, beforeEach, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { clienti, db, jurnal, sql, utilizatori } from '@/db'
import { adaugaZile } from '@/lib/data'
import { ascundeParola } from '@/lib/parola'
import { autentifica, inchideSesiunea, utilizatorDinCheie } from './autentificare'
import { fisaProdus, salveazaVarianta } from './catalog'
import { fisaCerere, ofertaDinCerere, salveazaCerere } from './cereri'
import { salveazaClient } from './clienti'
import { incarcaOferta } from './oferte'
import { alertaOferta } from './panou'
import { bazaDeProba } from './proba'
import { salveazaUtilizator } from './setari'

let b: Awaited<ReturnType<typeof bazaDeProba>>
beforeEach(async () => { b = await bazaDeProba() })
afterAll(() => sql.end())

it('intră cu parola bună și iese', async () => {
  await db.update(utilizatori).set({ parola: await ascundeParola('o parolă lungă') }).where(eq(utilizatori.id, b.ana.id))
  const cheie = await autentifica(' ANA@exemplu.ro ', 'o parolă lungă')
  expect((await utilizatorDinCheie(cheie))?.nume).toBe('Ana')
  await inchideSesiunea(cheie)
  expect(await utilizatorDinCheie(cheie)).toBeNull()
})
it('blochează contul după cinci parole greșite', async () => {
  await db.update(utilizatori).set({ parola: await ascundeParola('corecta-123') }).where(eq(utilizatori.id, b.ana.id))
  for (let i = 0; i < 5; i++) await expect(autentifica('ana@exemplu.ro', 'gresit')).rejects.toThrow(/greșită/)
  await expect(autentifica('ana@exemplu.ro', 'corecta-123')).rejects.toThrow(/15 minute/)
})
it('un cont oprit nu mai are acces', async () => {
  await db.update(utilizatori).set({ parola: await ascundeParola('corecta-123') }).where(eq(utilizatori.id, b.ana.id))
  const cheie = await autentifica('ana@exemplu.ro', 'corecta-123')
  await db.update(utilizatori).set({ activ: false }).where(eq(utilizatori.id, b.ana.id))
  expect(await utilizatorDinCheie(cheie)).toBeNull()
})
it('vânzătorul nu schimbă prețuri, utilizatori sau nivelul clientului', async () => {
  const v = { grosimeMm: 20, finisaj: 'lustruit', codSaga: '', costBani: 1, costMoneda: 'RON' as const, modPret: 'fix' as const, modBp: 0, activ: true, preturi: [] }
  await expect(salveazaVarianta(b.ana, b.produs.id, b.varianta.id, v)).rejects.toThrow(/dreptul/)
  await expect(salveazaUtilizator(b.mara, null, { nume: 'X', email: 'x@exemplu.ro', telefon: '', rol: 'admin', activ: true, discountMaxBp: 0, parola: '1234567890' })).rejects.toThrow(/dreptul/)
  await salveazaClient(b.ana, b.client.id, { fel: 'firma', nume: 'Casa Exemplu SRL', nivelId: b.std.id })
  expect((await db.select().from(clienti))[0]!.nivelId).toBe(b.arh.id)
})
it('ascunde costul din fișa produsului și notează schimbarea de preț', async () => {
  await salveazaVarianta(b.mara, b.produs.id, b.varianta.id, {
    grosimeMm: 20, finisaj: 'lustruit', codSaga: 'GR-20', costBani: 21000, costMoneda: 'RON', modPret: 'fix', modBp: 0, activ: true,
    preturi: [{ nivelId: b.std.id, bani: 45000, moneda: 'RON' }, { nivelId: b.arh.id, bani: 36000, moneda: 'RON' }],
  })
  expect((await fisaProdus(b.ana, b.produs.id)).variante[0]!.costBani).toBeNull()
  const mesaje = (await db.select().from(jurnal)).map((j) => j.mesaj)
  expect(mesaje).toEqual(['2 cm, lustruit, nivel Standard: 400,00 RON → 450,00 RON'])
})
it('face client și ofertă dintr-o cerere, doar pentru responsabil', async () => {
  const id = await salveazaCerere(b.ana, null, { nume: 'Ioana Exemplu', telefon: '0700 000 000', lucrare: 'Trepte interioare\n14 bucăți' })
  await expect(fisaCerere(b.dan, id)).rejects.toThrow(/nu există/)
  const o = await incarcaOferta(b.ana, await ofertaDinCerere(b.ana, id))
  expect(o.titlu).toBe('Trepte interioare')
  const o2 = await incarcaOferta(b.ana, await ofertaDinCerere(b.ana, id))
  expect(o2.clientId).toBe(o.clientId)
})
it('colorează ofertele fără răspuns la 7 și 14 zile', () => {
  const trimisaLa = new Date('2027-01-10T10:00:00Z')
  const la = (n: number) => alertaOferta({ stare: 'trimisa', trimisaLa }, adaugaZile('2027-01-10', n)).alerta
  expect([6, 7, 13, 14].map(la)).toEqual([null, 'galben', 'galben', 'rosu'])
  expect(alertaOferta({ stare: 'acceptata', trimisaLa }, '2027-03-01').alerta).toBeNull()
})
