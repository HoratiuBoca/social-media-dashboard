'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { parseCurs } from '@/lib/numere'
import { cereUtilizator } from '@/lib/sesiune'
import { salveazaClient } from '@/servicii/clienti'
import { Eroare } from '@/servicii/comun'
import * as s from '@/servicii/oferte'
import { gol, incearca, numar, txt, type Rezultat } from './baza'

export async function actOfertaNoua(clientId: string) {
  redirect(`/oferte/${await s.creeazaOferta(await cereUtilizator(), { clientId, titlu: '' })}`)
}
export async function actCreeaza(_: Rezultat, f: FormData): Promise<Rezultat> {
  const u = await cereUtilizator()
  let id = ''
  const r = await incearca(async () => {
    const nou = txt(f, 'clientNou').trim()
    const ales = z.uuid().safeParse(txt(f, 'clientId'))
    if (!nou && !ales.success) throw new Eroare('Alege un client sau scrie numele unuia nou.')
    const clientId = nou ? await salveazaClient(u, null, { fel: txt(f, 'fel') === 'firma' ? 'firma' : 'persoana', nume: nou, telefon: txt(f, 'telefon') }) : ales.data!
    id = await s.creeazaOferta(u, { clientId, titlu: txt(f, 'titlu') })
  })
  if (r?.gata) redirect(`/oferte/${id}`)
  return r
}

export type RaspunsSalvare = { ok: true; rev: number } | { ok: false; mesaj: string }
export async function actSalveaza(id: string, rev: number, date: s.AntetOferta & { corp: unknown }): Promise<RaspunsSalvare> {
  const u = await cereUtilizator()
  let nou = rev
  const r = await incearca(async () => { nou = (await s.salveazaOferta(u, id, rev, date)).rev })
  return r?.eroare ? { ok: false, mesaj: r.eroare } : { ok: true, rev: nou }
}
export async function actConditii(id: string, rev: number, _: Rezultat, f: FormData): Promise<Rezultat> {
  const u = await cereUtilizator()
  const r = await incearca(() => s.schimbaConditii(u, id, rev, {
    moneda: txt(f, 'moneda') === 'EUR' ? 'EUR' : 'RON', curs: numar(f, 'curs', 'Cursul', parseCurs) ?? 0,
    cotaTvaBp: numar(f, 'cotaTva', 'Cota de TVA') ?? 0, preturiCuTva: txt(f, 'tva') === 'inclus', clientId: gol(txt(f, 'clientId')) ?? undefined,
  }))
  revalidatePath(`/oferte/${id}`)
  return r
}
export async function actTrimite(id: string): Promise<Rezultat> {
  const u = await cereUtilizator()
  const r = await incearca(async () => { await s.trimiteOferta(u, id) })
  revalidatePath('/oferte', 'layout')
  return r
}
export async function actRevizuieste(id: string): Promise<Rezultat> {
  const u = await cereUtilizator()
  const r = await incearca(() => s.revizuiesteOferta(u, id))
  revalidatePath('/oferte', 'layout')
  return r
}
export async function actAccepta(id: string): Promise<Rezultat> {
  const u = await cereUtilizator()
  const r = await incearca(() => s.acceptaOferta(u, id))
  revalidatePath('/oferte', 'layout')
  return r
}
export async function actRefuza(id: string, _: Rezultat, f: FormData): Promise<Rezultat> {
  const u = await cereUtilizator()
  const r = await incearca(() => s.refuzaOferta(u, id, txt(f, 'motiv')))
  revalidatePath('/oferte', 'layout')
  return r
}
/** Singura acțiune fără cont: clientul are doar cheia din link. */
export async function actSemneaza(cheie: string, versiune: number, date: { nume: string; semnatura: string; alegeri: Record<string, string> }): Promise<Rezultat> {
  const intrare = z.object({ nume: z.string().max(200), semnatura: z.string().max(400_000), alegeri: z.record(z.string().max(60), z.string().max(64)) }).safeParse(date)
  const r = await incearca(async () => {
    if (!intrare.success) throw new Eroare('Datele trimise nu sunt corecte. Reîncarcă pagina.')
    await s.semneazaOferta(cheie, versiune, intrare.data)
  })
  revalidatePath(`/o/${cheie}`)
  return r
}
