'use server'
import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db, produse } from '@/db'
import { ROLURI, type Rol } from '@/lib/drepturi'
import { parseCurs, parseMm } from '@/lib/numere'
import { UNITATI, type Unitate } from '@/lib/oferta/tipuri'
import { cereUtilizator } from '@/lib/sesiune'
import { salveazaProdus, salveazaVarianta } from '@/servicii/catalog'
import { listaNiveluri } from '@/servicii/clienti'
import { cere, noteaza } from '@/servicii/comun'
import { salveazaDepozit } from '@/servicii/stoc'
import { adaugaNivel, salveazaSetari, salveazaUtilizator } from '@/servicii/setari'
import { gol, incearca, numar, pozaDin, txt, type Rezultat } from './baza'

export async function actProdus(id: string | null, _: Rezultat, f: FormData): Promise<Rezultat> {
  const u = await cereUtilizator()
  let nou = ''
  const r = await incearca(async () => {
    cere(u, 'catalog')
    const poza = await pozaDin(f)
    const unitate = txt(f, 'unitate') as Unitate
    nou = await salveazaProdus(u, id, {
      nume: txt(f, 'nume'), fel: txt(f, 'fel') as 'material', categorie: txt(f, 'categorie'),
      unitate: UNITATI.includes(unitate) ? unitate : 'BUC', activ: id ? f.has('activ') : true,
    })
    if (poza) {
      await db.update(produse).set({ imagine: await poza() }).where(eq(produse.id, nou))
      await noteaza(db, u, 'produs', nou, 'A schimbat poza.')
    }
  })
  if (r?.gata && !id) redirect(`/catalog/${nou}`)
  revalidatePath('/catalog', 'layout')
  return r
}

export async function actVarianta(produsId: string, id: string | null, _: Rezultat, f: FormData): Promise<Rezultat> {
  const u = await cereUtilizator()
  const r = await incearca(async () => {
    const mod = txt(f, 'modPret')
    const moneda = (n: string) => (txt(f, n) === 'EUR' ? 'EUR' as const : 'RON' as const)
    await salveazaVarianta(u, produsId, id, {
      grosimeMm: numar(f, 'grosime', 'Grosimea', parseMm), finisaj: txt(f, 'finisaj'), codSaga: txt(f, 'codSaga'),
      costBani: numar(f, 'cost', 'Costul'), costMoneda: moneda('costMoneda'),
      modPret: mod === 'adaos' || mod === 'marja' ? mod : 'fix', modBp: numar(f, 'modBp', 'Procentul') ?? 0, activ: id ? f.has('activ') : true,
      preturi: (await listaNiveluri()).map((n) => ({ nivelId: n.id, bani: numar(f, `pret_${n.id}`, `Prețul ${n.nume}`), moneda: moneda(`moneda_${n.id}`) })),
    })
  })
  revalidatePath('/catalog', 'layout')
  return r
}

export async function actSetari(_: Rezultat, f: FormData): Promise<Rezultat> {
  const u = await cereUtilizator()
  const r = await incearca(() => salveazaSetari(u, {
    firma: txt(f, 'firma'), cif: txt(f, 'cif'), regCom: txt(f, 'regCom'), adresa: txt(f, 'adresa'), telefon: txt(f, 'telefon'), email: txt(f, 'email'), banca: txt(f, 'banca'), iban: txt(f, 'iban'),
    cotaTvaBp: numar(f, 'cotaTva', 'Cota de TVA') ?? 0, curs: numar(f, 'curs', 'Cursul', parseCurs) ?? 0,
    valabilitateZile: numar(f, 'valabilitate', 'Valabilitatea', (t) => (/^\d+$/.test(t) ? Number(t) : null)) ?? 0, note: txt(f, 'note'), avansBp: numar(f, 'avans', 'Avansul') ?? 0,
  }))
  revalidatePath('/setari')
  return r
}
export async function actUtilizator(id: string | null, _: Rezultat, f: FormData): Promise<Rezultat> {
  const u = await cereUtilizator()
  const rol = txt(f, 'rol') as Rol
  const r = await incearca(() => salveazaUtilizator(u, id, {
    nume: txt(f, 'nume'), email: txt(f, 'email').trim(), telefon: txt(f, 'telefon'), rol: ROLURI.includes(rol) ? rol : 'vanzator',
    activ: id ? f.has('activ') : true, discountMaxBp: numar(f, 'discountMax', 'Discountul maxim') ?? 0, depozitId: gol(txt(f, 'depozitId')), parola: txt(f, 'parola'),
  }))
  revalidatePath('/setari')
  return r
}
export async function actNivel(_: Rezultat, f: FormData): Promise<Rezultat> {
  const u = await cereUtilizator()
  const r = await incearca(() => adaugaNivel(u, txt(f, 'nume')))
  revalidatePath('/setari')
  return r
}
export async function actDepozit(id: string | null, _: Rezultat, f: FormData): Promise<Rezultat> {
  const u = await cereUtilizator()
  const r = await incearca(() => salveazaDepozit(u, id, { nume: txt(f, 'nume'), adresa: txt(f, 'adresa'), harta: txt(f, 'harta'), activ: id ? f.has('activ') : true }))
  revalidatePath('/', 'layout')
  return r
}
