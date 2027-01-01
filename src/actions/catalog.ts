'use server'
import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db, imagini, produse } from '@/db'
import { ROLURI, type Rol } from '@/lib/drepturi'
import { pregatesteImagine } from '@/lib/imagine'
import { parseCurs, parseMm } from '@/lib/numere'
import { UNITATI, type Unitate } from '@/lib/oferta/tipuri'
import { cereUtilizator } from '@/lib/sesiune'
import { salveazaProdus, salveazaVarianta } from '@/servicii/catalog'
import { listaNiveluri } from '@/servicii/clienti'
import { cere, Eroare, noteaza } from '@/servicii/comun'
import { adaugaNivel, salveazaSetari, salveazaUtilizator } from '@/servicii/setari'
import { incearca, numar, txt, type Rezultat } from './baza'

export async function actProdus(id: string | null, _: Rezultat, f: FormData): Promise<Rezultat> {
  const u = await cereUtilizator()
  let nou = ''
  const r = await incearca(async () => {
    cere(u, 'catalog')
    const poza = f.get('poza')
    let imagine: Buffer | null = null
    if (poza instanceof File && poza.size) {
      if (poza.size > 8_000_000) throw new Eroare('Poza este prea mare. Alege una sub 8 MB.')
      imagine = await pregatesteImagine(Buffer.from(await poza.arrayBuffer())).catch(() => { throw new Eroare('Fișierul ales nu este o poză JPG, PNG sau WebP.') })
    }
    const unitate = txt(f, 'unitate') as Unitate
    nou = await salveazaProdus(u, id, {
      nume: txt(f, 'nume'), fel: txt(f, 'fel') as 'material', categorie: txt(f, 'categorie'),
      unitate: UNITATI.includes(unitate) ? unitate : 'BUC', activ: id ? f.has('activ') : true,
    })
    if (imagine) {
      const [i] = await db.insert(imagini).values({ tip: 'image/jpeg', date: imagine }).returning({ id: imagini.id })
      await db.update(produse).set({ imagine: `/imagini/${i!.id}` }).where(eq(produse.id, nou))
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
    valabilitateZile: numar(f, 'valabilitate', 'Valabilitatea', (t) => (/^\d+$/.test(t) ? Number(t) : null)) ?? 0, note: txt(f, 'note'),
  }))
  revalidatePath('/setari')
  return r
}
export async function actUtilizator(id: string | null, _: Rezultat, f: FormData): Promise<Rezultat> {
  const u = await cereUtilizator()
  const rol = txt(f, 'rol') as Rol
  const r = await incearca(() => salveazaUtilizator(u, id, {
    nume: txt(f, 'nume'), email: txt(f, 'email').trim(), telefon: txt(f, 'telefon'), rol: ROLURI.includes(rol) ? rol : 'vanzator',
    activ: id ? f.has('activ') : true, discountMaxBp: numar(f, 'discountMax', 'Discountul maxim') ?? 0, parola: txt(f, 'parola'),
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
