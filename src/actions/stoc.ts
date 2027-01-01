'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { adaugaZile, azi } from '@/lib/data'
import { parseMm } from '@/lib/numere'
import { cereUtilizator } from '@/lib/sesiune'
import { FELURI_PLACA, type FelPlaca } from '@/lib/stoc'
import { cere, type Utilizator } from '@/servicii/comun'
import { confirmaLipsa, gasita, inchideInventar, pornesteInventar, scoateDinLista, type Scanata } from '@/servicii/inventar'
import { adaugaInStoc, corecteaza, elibereaza, muta, readu, rezerva, scoate, taie, type FelIesire } from '@/servicii/stoc'
import { gol, incearca, intreg, numar, pozaDin, txt, type Rezultat } from './baza'

const reimprospateaza = () => { revalidatePath('/stoc', 'layout'); revalidatePath('/oferte', 'layout'); revalidatePath('/') }
async function ruleaza(f: (u: Utilizator) => Promise<unknown>): Promise<Rezultat> {
  const u = await cereUtilizator()
  const r = await incearca(async () => { await f(u) })
  reimprospateaza()
  return r
}
const fel = (v: string): FelPlaca => (FELURI_PLACA.includes(v as FelPlaca) ? (v as FelPlaca) : 'placa')

export async function actAdaugaStoc(_: Rezultat, f: FormData): Promise<Rezultat> {
  let coduri: string[] = []
  const r = await ruleaza(async (u) => {
    cere(u, 'stoc')
    coduri = await adaugaInStoc(u, {
      variantaId: txt(f, 'variantaId'), fel: fel(txt(f, 'fel')), lungimeMm: numar(f, 'lungime', 'Lungimea', parseMm)!, latimeMm: numar(f, 'latime', 'Lățimea', parseMm)!, bucati: numar(f, 'bucati', 'Numărul de bucăți', intreg)!,
      depozitId: txt(f, 'depozitId'), raft: txt(f, 'raft'), lot: txt(f, 'lot'), defecte: txt(f, 'defecte'), costMpBani: numar(f, 'cost', 'Costul'), consignatie: f.has('consignatie'), furnizorId: gol(txt(f, 'furnizorId')),
    })
  })
  if (r?.gata) redirect(`/stoc?coduri=${coduri.join(',')}`)
  return r
}
export const actMuta = async (cod: string, _: Rezultat, f: FormData) => ruleaza((u) => muta(u, cod, txt(f, 'depozitId'), txt(f, 'raft')))
export const actCorecteaza = async (cod: string, _: Rezultat, f: FormData) => ruleaza(async (u) => {
  cere(u, 'stoc')
  const poza = await pozaDin(f)
  await corecteaza(u, cod, {
    lungimeMm: numar(f, 'lungime', 'Lungimea', parseMm)!, latimeMm: numar(f, 'latime', 'Lățimea', parseMm)!, bucati: f.has('bucati') ? numar(f, 'bucati', 'Numărul de bucăți', intreg)! : 1,
    lot: txt(f, 'lot'), defecte: txt(f, 'defecte'), costMpBani: numar(f, 'cost', 'Costul'),
  }, await poza?.())
})
export const actRezerva = async (cod: string, _: Rezultat, f: FormData) => ruleaza((u) => {
  const [tip, id] = txt(f, 'pentru').split(':')
  return rezerva(u, cod, { ofertaId: tip === 'oferta' ? id : null, clientId: tip === 'client' ? id : null, panaLa: txt(f, 'panaLa'), bucati: numar(f, 'bucati', 'Numărul de bucăți', intreg) ?? undefined })
})
/** Dintr-o apăsare, când piatra se alege pentru o ofertă deschisă. */
export const actRezervaRapid = async (cod: string, ofertaId: string, panaLa: string) => ruleaza((u) => rezerva(u, cod, { ofertaId, panaLa: panaLa < azi() ? adaugaZile(azi(), 7) : panaLa }))
export const actElibereaza = async (id: string) => ruleaza((u) => elibereaza(u, id))
export const actScoate = async (cod: string, _: Rezultat, f: FormData) =>
  ruleaza((u) => scoate(u, cod, { fel: txt(f, 'fel') as FelIesire, bucati: numar(f, 'bucati', 'Numărul de bucăți', intreg) ?? undefined, ofertaId: gol(txt(f, 'ofertaId')), motiv: txt(f, 'motiv') }))
export const actReadu = async (cod: string) => ruleaza((u) => readu(u, cod))
export async function actTaie(cod: string, t: Parameters<typeof taie>[2]): Promise<{ eroare?: string; coduri?: string[] }> {
  let coduri: string[] = []
  const r = await ruleaza(async (u) => { coduri = await taie(u, cod, t) })
  return r?.eroare ? { eroare: r.eroare } : { coduri }
}

/* ---------- Inventar ---------- */

export async function actInventar(_: Rezultat, f: FormData): Promise<Rezultat> {
  let id = ''
  const r = await ruleaza(async (u) => { id = await pornesteInventar(u, txt(f, 'depozitId')) })
  if (r?.gata) redirect(`/stoc/inventar/${id}`)
  return r
}
export async function actGasita(id: string, cod: string, alte: { bucati?: number; raft?: string }): Promise<{ eroare?: string; placa?: Scanata }> {
  const u = await cereUtilizator()
  let placa: Scanata | undefined
  const r = await incearca(async () => { placa = await gasita(u, id, cod, alte) })
  revalidatePath(`/stoc/inventar/${id}`)
  return r?.eroare ? { eroare: r.eroare } : { placa }
}
export const actScoateDinLista = async (id: string, cod: string) => ruleaza((u) => scoateDinLista(u, id, cod))
export const actInchideInventar = async (id: string) => ruleaza((u) => inchideInventar(u, id))
export const actConfirmaLipsa = async (id: string, cod: string) => ruleaza((u) => confirmaLipsa(u, id, cod))
