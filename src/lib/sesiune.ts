import 'server-only'
import { cookies } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { cache } from 'react'
import { poate, type Drept } from '@/lib/drepturi'
import { utilizatorDinCheie } from '@/servicii/autentificare'

export const COOKIE_SESIUNE = 'marmorex_sesiune'

export const utilizatorCurent = cache(async () => {
  const cheie = (await cookies()).get(COOKIE_SESIUNE)?.value
  return cheie ? utilizatorDinCheie(cheie) : null
})
/** `inapoi` este pagina la care se întoarce omul după ce intră, de exemplu din eticheta scanată. */
export async function cereUtilizator(inapoi?: string) {
  return (await utilizatorCurent()) ?? redirect(inapoi ? `/intra?la=${encodeURIComponent(inapoi)}` : '/intra')
}
/** Pagina se deschide cu oricare dintre drepturile date; altfel nu există. */
export async function cerePagina(...drepturi: Drept[]) {
  const u = await cereUtilizator()
  if (!drepturi.some((d) => poate(u.rol, d))) notFound()
  return u
}
/** Doar adrese din aplicație, ca un link străin să nu poată trimite omul în altă parte după ce intră. */
export const inapoiSigur = (v: unknown) => (typeof v === 'string' && /^\/(stoc\/[A-Z]-\d{4,8}|sarcini\/[0-9a-f-]{36})$/.test(v) ? v : '/')
