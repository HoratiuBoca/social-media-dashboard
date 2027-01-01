import 'server-only'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { utilizatorDinCheie } from '@/servicii/autentificare'

export const COOKIE_SESIUNE = 'marmorex_sesiune'

export const utilizatorCurent = cache(async () => {
  const cheie = (await cookies()).get(COOKIE_SESIUNE)?.value
  return cheie ? utilizatorDinCheie(cheie) : null
})
export async function cereUtilizator() {
  return (await utilizatorCurent()) ?? redirect('/intra')
}
