'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { cereUtilizator } from '@/lib/sesiune'
import { adaugaNota, ofertaDinCerere, pierdeCererea, salveazaCerere } from '@/servicii/cereri'
import { punePretSpecial, salveazaClient, type DateClient } from '@/servicii/clienti'
import { Eroare } from '@/servicii/comun'
import { gol, incearca, numar, txt, type Rezultat } from './baza'

export async function actClient(id: string | null, _: Rezultat, f: FormData): Promise<Rezultat> {
  const u = await cereUtilizator()
  let nou = ''
  const r = await incearca(async () => {
    const date = Object.fromEntries(['nume', 'cif', 'regCom', 'codSaga', 'contact', 'telefon', 'email', 'adresa', 'localitate', 'judet', 'note'].map((k) => [k, txt(f, k)])) as unknown as DateClient
    nou = await salveazaClient(u, id, { ...date, fel: txt(f, 'fel') === 'persoana' ? 'persoana' : 'firma', nivelId: gol(txt(f, 'nivelId')) ?? undefined })
  })
  if (r?.gata && !id) redirect(`/clienti/${nou}`)
  revalidatePath('/clienti', 'layout')
  return r
}
export async function actPretSpecial(clientId: string, _: Rezultat, f: FormData): Promise<Rezultat> {
  const u = await cereUtilizator()
  const r = await incearca(async () => {
    const variantaId = z.uuid().safeParse(txt(f, 'variantaId'))
    if (!variantaId.success) throw new Eroare('Alege materialul sau serviciul.')
    const bani = numar(f, 'bani', 'Prețul')
    if (bani === null) throw new Eroare('Scrie prețul.')
    await punePretSpecial(u, clientId, variantaId.data, { bani, moneda: txt(f, 'moneda') === 'EUR' ? 'EUR' : 'RON', pana: gol(txt(f, 'pana')) })
  })
  revalidatePath(`/clienti/${clientId}`)
  return r
}
export async function actStergePretSpecial(clientId: string, variantaId: string) {
  await punePretSpecial(await cereUtilizator(), clientId, variantaId, null)
  revalidatePath(`/clienti/${clientId}`)
}

export async function actCerere(id: string | null, _: Rezultat, f: FormData): Promise<Rezultat> {
  const u = await cereUtilizator()
  let nou = ''
  const r = await incearca(async () => {
    nou = await salveazaCerere(u, id, {
      nume: txt(f, 'nume'), telefon: txt(f, 'telefon'), email: txt(f, 'email'), sursa: txt(f, 'sursa'), lucrare: txt(f, 'lucrare'),
      valoareBani: numar(f, 'valoare', 'Valoarea estimată'), revenireLa: gol(txt(f, 'revenireLa')), clientId: gol(txt(f, 'clientId')),
    })
  })
  if (r?.gata && !id) redirect(`/cereri/${nou}`)
  revalidatePath('/cereri', 'layout')
  return r
}
export async function actNota(id: string, _: Rezultat, f: FormData): Promise<Rezultat> {
  const u = await cereUtilizator()
  const r = await incearca(() => adaugaNota(u, id, txt(f, 'text'), gol(txt(f, 'revenireLa'))))
  revalidatePath('/cereri', 'layout')
  return r
}
export async function actPierde(id: string, _: Rezultat, f: FormData): Promise<Rezultat> {
  const u = await cereUtilizator()
  const r = await incearca(() => pierdeCererea(u, id, txt(f, 'motiv')))
  revalidatePath('/cereri', 'layout')
  return r
}
export async function actOfertaDinCerere(id: string) {
  redirect(`/oferte/${await ofertaDinCerere(await cereUtilizator(), id)}`)
}
