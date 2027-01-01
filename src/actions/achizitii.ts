'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { parseCurs, parseMm } from '@/lib/numere'
import { cereUtilizator } from '@/lib/sesiune'
import { fisaComanda, incheieComanda, receptioneaza, salveazaComanda, salveazaCosturi, salveazaFurnizor, schimbaSosirea, trimiteComanda, type DateComanda } from '@/servicii/achizitii'
import { cere, type Utilizator } from '@/servicii/comun'
import { gol, incearca, intreg, numar, txt, type Rezultat } from './baza'

async function ruleaza(f: (u: Utilizator) => Promise<unknown>): Promise<Rezultat> {
  const u = await cereUtilizator()
  const r = await incearca(async () => { await f(u) })
  for (const c of ['/achizitii', '/stoc', '/catalog']) revalidatePath(c, 'layout')
  revalidatePath('/')
  return r
}
export async function actFurnizor(id: string | null, _: Rezultat, f: FormData): Promise<Rezultat> {
  let nou = ''
  const r = await ruleaza(async (u) => {
    nou = await salveazaFurnizor(u, id, {
      nume: txt(f, 'nume'), cif: txt(f, 'cif'), tara: txt(f, 'tara'), adresa: txt(f, 'adresa'), contact: txt(f, 'contact'), telefon: txt(f, 'telefon'), email: txt(f, 'email'),
      moneda: txt(f, 'moneda') === 'RON' ? 'RON' : 'EUR', codSaga: txt(f, 'codSaga'), note: txt(f, 'note'), activ: id ? f.has('activ') : true,
    })
  })
  if (r?.gata && !id) redirect(`/achizitii/furnizori/${nou}`)
  return r
}
export async function actComanda(id: string | null, date: DateComanda, trimite: boolean): Promise<{ eroare?: string; id?: string }> {
  let salvata = id ?? undefined
  const r = await ruleaza(async (u) => {
    salvata = await salveazaComanda(u, id, date)
    if (trimite) await trimiteComanda(u, salvata)
  })
  return { id: salvata, ...(r?.eroare ? { eroare: r.eroare } : {}) }
}
export const actSosire = async (id: string, _: Rezultat, f: FormData) => ruleaza((u) => schimbaSosirea(u, id, gol(txt(f, 'sosireLa'))))
export const actIncheie = async (id: string) => ruleaza((u) => incheieComanda(u, id))
export const actReceptie = async (id: string, _: Rezultat, f: FormData) => ruleaza(async (u) => {
  cere(u, 'stoc')
  const { linii } = await fisaComanda(u, id)
  return receptioneaza(u, id, {
    document: txt(f, 'document'), data: txt(f, 'data'), depozitId: txt(f, 'depozitId'),
    linii: linii.filter((l) => l.bucati > l.primite).map((l) => ({
      linieId: l.id, bucati: numar(f, `bucati_${l.id}`, `Bucățile de ${l.nume}`, intreg) ?? 0, lungimeMm: numar(f, `lungime_${l.id}`, 'Lungimea', parseMm) ?? l.lungimeMm, latimeMm: numar(f, `latime_${l.id}`, 'Lățimea', parseMm) ?? l.latimeMm,
      raft: txt(f, `raft_${l.id}`), lot: txt(f, `lot_${l.id}`),
    })),
  })
})
export const actCosturi = async (receptieId: string, _: Rezultat, f: FormData) =>
  ruleaza((u) => salveazaCosturi(u, receptieId, { curs: numar(f, 'curs', 'Cursul', parseCurs) ?? 0, transportBani: numar(f, 'transport', 'Transportul') ?? 0, inCatalog: f.has('inCatalog') }))
