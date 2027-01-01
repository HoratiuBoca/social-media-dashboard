'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import type { ModPlata } from '@/db'
import { FELURI_SARCINA, type FelSarcina } from '@/lib/program'
import { cereUtilizator } from '@/lib/sesiune'
import type { Loc } from '@/lib/traseu'
import { actNou, renuntaLaAct } from '@/servicii/acte'
import { Eroare, type Utilizator } from '@/servicii/comun'
import * as l from '@/servicii/lucrari'
import * as p from '@/servicii/program'
import * as s from '@/servicii/sarcini'
import { gol, incearca, intreg, numar, pozaDin, txt, type Rezultat } from './baza'

const reimprospateaza = () => { for (const c of ['/lucrari', '/oferte', '/sarcini', '/program', '/stoc']) revalidatePath(c, 'layout'); revalidatePath('/') }
async function ruleaza(f: (u: Utilizator) => Promise<unknown>): Promise<Rezultat> {
  const u = await cereUtilizator()
  const r = await incearca(async () => { await f(u) })
  reimprospateaza()
  return r
}

/* ---------- Lucrarea ---------- */

export async function actPorneste(ofertaId: string): Promise<Rezultat> {
  let id = ''
  const r = await ruleaza(async (u) => { id = await l.porneste(u, ofertaId) })
  if (r?.gata) redirect(`/lucrari/${id}`)
  return r
}
export const actDateLucrare = async (id: string, _: Rezultat, f: FormData) => ruleaza((u) => l.salveazaLucrarea(u, id, {
  adresa: txt(f, 'adresa'), contact: txt(f, 'contact'), telefon: txt(f, 'telefon'), note: txt(f, 'note'), depozitId: txt(f, 'depozitId'), harta: txt(f, 'harta'), avansBp: numar(f, 'avans', 'Avansul') ?? 0,
}))
export const actSalveazaLocul = async (id: string, loc: Loc) => ruleaza((u) => l.salveazaLocul(u, id, loc))
export const actIncasare = async (id: string, _: Rezultat, f: FormData) => ruleaza((u) => l.noteazaIncasarea(u, id, {
  data: txt(f, 'data'), bani: numar(f, 'suma', 'Suma') ?? 0, moneda: txt(f, 'moneda') === 'EUR' ? 'EUR' : 'RON', mod: txt(f, 'mod') as ModPlata, document: txt(f, 'document'),
}))
export const actAnuleazaIncasarea = async (id: string, incasareId: string) => ruleaza((u) => l.anuleazaIncasarea(u, id, incasareId))
export const actAnuleazaLucrarea = async (id: string, _: Rezultat, f: FormData) => ruleaza((u) => l.anuleazaLucrarea(u, id, txt(f, 'motiv')))

export async function actActNou(id: string): Promise<Rezultat> {
  let act = ''
  const r = await ruleaza(async (u) => { act = await actNou(u, id) })
  if (r?.gata) redirect(`/oferte/${act}`)
  return r
}
export async function actRenuntaLaAct(id: string, lucrareId: string): Promise<Rezultat> {
  const r = await ruleaza((u) => renuntaLaAct(u, id))
  if (r?.gata) redirect(`/lucrari/${lucrareId}`)
  return r
}

/* ---------- Programul ---------- */

const bifate = (f: FormData) => f.getAll('oameni').map(String)
const sarcina = (f: FormData): p.DateSarcina => ({
  nume: txt(f, 'nume'), dela: txt(f, 'dela'), zile: numar(f, 'zile', 'Zilele', intreg)!, ora: txt(f, 'ora'), oraPana: txt(f, 'oraPana'), utilajId: gol(txt(f, 'utilajId')), oameni: bifate(f), note: txt(f, 'note'),
})
export type Previzualizare = Awaited<ReturnType<typeof p.previzualizare>>
export async function actPrevizualizare(lucrareId: string, fluxId: string, montaj: string | null): Promise<{ eroare?: string; date?: Previzualizare }> {
  const u = await cereUtilizator()
  let date: Previzualizare | undefined
  const r = await incearca(async () => { date = await p.previzualizare(u, lucrareId, fluxId, montaj) })
  return r?.eroare ? { eroare: r.eroare } : { date }
}
export const actProgrameaza = async (id: string, _: Rezultat, f: FormData) => ruleaza((u) => p.programeaza(u, id, {
  fluxId: txt(f, 'fluxId'), montaj: txt(f, 'montaj'), ora: txt(f, 'ora'), oraPana: txt(f, 'oraPana'), oameni: bifate(f), inghesuit: f.has('inghesuit'),
}))
export const actMutaMontajul = async (id: string, _: Rezultat, f: FormData) => ruleaza((u) => p.mutaMontajul(u, id, txt(f, 'montaj'), f.has('inghesuit')))
export const actMutaSarcina = async (id: string, unde: Parameters<typeof p.mutaSarcina>[2]) => ruleaza((u) => p.mutaSarcina(u, id, unde))
export const actSarcina = async (id: string, _: Rezultat, f: FormData) => ruleaza((u) => p.salveazaSarcina(u, id, sarcina(f)))
export const actSarcinaNoua = async (lucrareId: string, _: Rezultat, f: FormData) => ruleaza((u) => {
  const fel = txt(f, 'fel') as FelSarcina
  if (!FELURI_SARCINA.includes(fel)) throw new Eroare('Alege felul sarcinii.')
  return p.adaugaSarcina(u, lucrareId, fel, sarcina(f))
})
export const actStergeSarcina = async (id: string) => ruleaza((u) => p.stergeSarcina(u, id))
export async function actBlocheaza(_: Rezultat, f: FormData): Promise<Rezultat & { cad?: number } | null> {
  let cad = 0
  const r = await ruleaza(async (u) => { cad = await p.blocheaza(u, txt(f, 'dela'), txt(f, 'panaLa'), txt(f, 'motiv')) })
  return r && { ...r, cad }
}
export const actDeblocheaza = async (zi: string) => ruleaza((u) => p.deblocheaza(u, zi))

/* ---------- Lucrul ---------- */

export const actIncepe = async (id: string) => ruleaza((u) => s.incepe(u, id))
export const actPauza = async (id: string) => ruleaza((u) => s.pauza(u, id))
export const actGata = async (id: string) => ruleaza((u) => s.gata(u, id))
export const actReia = async (id: string) => ruleaza((u) => s.reia(u, id))
export const actBifeaza = async (id: string, cheie: string, da: boolean) => ruleaza((u) => s.bifeaza(u, id, cheie, da))
export const actPoza = async (lucrareId: string, sarcinaId: string | null, f: FormData) => ruleaza(async (u) => {
  const poza = await pozaDin(f, true)
  if (!poza) throw new Eroare('Alege o poză.')
  await s.adaugaPoza(u, { lucrareId, sarcinaId }, poza, txt(f, 'nota'))
})
export const actStergePoza = async (id: string) => ruleaza((u) => s.stergePoza(u, id))
export async function actPreda(id: string, date: Parameters<typeof s.preda>[2]): Promise<Rezultat> {
  const intrare = z.object({ nume: z.string().max(200), semnatura: z.string().max(400_000).nullable(), observatii: z.string().max(4000), motivFaraSemnatura: z.string().max(1000) }).safeParse(date)
  return ruleaza((u) => {
    if (!intrare.success) throw new Eroare('Datele trimise nu sunt corecte. Reîncarcă pagina.')
    return s.preda(u, id, intrare.data)
  })
}

/** Fără cont: clientul are doar cheia din link. */
export async function actVizita(cheie: string, sarcinaId: string, dela: string, ora: string, _: Rezultat, f: FormData): Promise<Rezultat> {
  const r = await incearca(() => s.raspundeVizitei(String(cheie), String(sarcinaId), { dela: String(dela), ora: String(ora) }, txt(f, 'raspuns') as 'confirmata' | 'alta_zi', txt(f, 'mesaj')))
  revalidatePath(`/v/${cheie}`)
  return r
}
