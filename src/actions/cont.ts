'use server'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { autentifica, inchideSesiunea, ZILE_SESIUNE } from '@/servicii/autentificare'
import { COOKIE_SESIUNE, inapoiSigur } from '@/lib/sesiune'
import { incearca, txt, type Rezultat } from './baza'

export async function intra(_: Rezultat, f: FormData): Promise<Rezultat> {
  const r = await incearca(async () => {
    const cheie = await autentifica(txt(f, 'email'), txt(f, 'parola'))
    ;(await cookies()).set(COOKIE_SESIUNE, cheie, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' && process.env.FARA_HTTPS !== 'da', path: '/', maxAge: ZILE_SESIUNE * 86_400 })
  })
  if (r?.gata) redirect(inapoiSigur(txt(f, 'la')))
  return r
}
export async function iesi() {
  const c = await cookies()
  const cheie = c.get(COOKIE_SESIUNE)?.value
  if (cheie) await inchideSesiunea(cheie)
  c.delete(COOKIE_SESIUNE)
  redirect('/intra')
}
export async function schimbaTema(tema: 'inchis' | 'luminos') {
  ;(await cookies()).set('tema', tema, { path: '/', maxAge: 31_536_000, sameSite: 'lax' })
}
