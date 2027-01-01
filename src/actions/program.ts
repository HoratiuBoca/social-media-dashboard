'use server'
import { revalidatePath } from 'next/cache'
import { cereUtilizator } from '@/lib/sesiune'
import { salveazaFlux, salveazaUtilaj } from '@/servicii/program'
import type { PasFlux } from '@/lib/program'
import { gol, incearca, numar, txt, type Rezultat } from './baza'

export async function actUtilaj(id: string | null, _: Rezultat, f: FormData): Promise<Rezultat> {
  const u = await cereUtilizator()
  const r = await incearca(() => salveazaUtilaj(u, id, { nume: txt(f, 'nume'), depozitId: gol(txt(f, 'depozitId')), mpPeZi: numar(f, 'mpPeZi', 'Mp pe zi'), activ: id ? f.has('activ') : true }))
  revalidatePath('/', 'layout')
  return r
}
export async function actFlux(id: string | null, date: { nume: string; implicit: boolean; activ: boolean; pasi: PasFlux[] }): Promise<Rezultat> {
  const u = await cereUtilizator()
  const r = await incearca(() => salveazaFlux(u, id, date))
  revalidatePath('/', 'layout')
  return r
}
