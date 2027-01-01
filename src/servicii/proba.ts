import { sql as q } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import { clienti, db, depozite, furnizori, niveluri, preturi, produse, setari, utilizatori, variante } from '@/db'
import { linieNoua, pachetNou, type Linie } from '@/lib/oferta/tipuri'
import type { Utilizator } from './comun'

/** Bază curată cu minimul necesar. Refuză să golească altceva decât o bază de test. */
export async function bazaDeProba() {
  if (!process.env.DATABASE_URL?.endsWith('_test')) throw new Error('Testele rulează doar pe o bază „_test”.')
  await migrate(db, { migrationsFolder: './drizzle' })
  await db.execute(q`truncate utilizatori, setari, niveluri, clienti, produse, cereri, oferte, contoare, jurnal, imagini, depozite, furnizori, fluxuri, utilaje, zile_blocate restart identity cascade`)
  await db.insert(setari).values({ id: 1, firma: 'Atelier Probă SRL', cif: 'RO12345678', curs: 50000 })
  const u = async (nume: string, rol: Utilizator['rol'], discountMaxBp = 500) =>
    (await db.insert(utilizatori).values({ nume, email: `${nume.toLowerCase()}@exemplu.ro`, parola: '-', rol, discountMaxBp }).returning())[0]! as Utilizator
  const [ana, dan, mara] = [await u('Ana', 'vanzator'), await u('Dan', 'vanzator'), await u('Mara', 'manager')]
  const gelu = await u('Gelu', 'gestionar')
  const [relu, sorin] = [await u('Relu', 'atelier'), await u('Sorin', 'montator')]
  const [oradea, arad] = await db.insert(depozite).values([{ nume: 'Oradea' }, { nume: 'Arad' }]).returning()
  const [furnizor] = await db.insert(furnizori).values({ nume: 'Cava Model', moneda: 'EUR' }).returning()
  const [std, arh] = await db.insert(niveluri).values([{ nume: 'Standard', implicit: true }, { nume: 'Arhitect' }]).returning()
  const [client] = await db.insert(clienti).values({ fel: 'firma', nume: 'Casa Exemplu SRL', cif: 'RO111', nivelId: arh!.id }).returning()
  const [granit] = await db.insert(produse).values({ nume: 'Granit Probă', fel: 'material', categorie: 'Granit', unitate: 'MP' }).returning()
  const [v] = await db.insert(variante).values({ produsId: granit!.id, grosimeMm: 20, finisaj: 'lustruit', codSaga: 'GR-20', costBani: 20000 }).returning()
  await db.insert(preturi).values([
    { variantaId: v!.id, nivelId: std!.id, bani: 40000, moneda: 'RON' },
    { variantaId: v!.id, nivelId: arh!.id, bani: 36000, moneda: 'RON' },
  ])
  return { ana, dan, mara, gelu, relu, sorin, oradea: oradea!, arad: arad!, furnizor: furnizor!, std: std!, arh: arh!, client: client!, varianta: v!, produs: granit! }
}

export const corpCu = (...linii: Partial<Linie>[]) => ({
  pachete: [{ ...pachetNou('Scară'), linii: linii.map((l) => ({ ...linieNoua(), descriere: 'Linie', ...l })) }],
})
