import 'server-only'
import { notFound } from 'next/navigation'
import { db, imagini } from '@/db'
import { pregatesteImagine } from '@/lib/imagine'
import { parseSutimi } from '@/lib/numere'
import { Eroare } from '@/servicii/comun'

export type Rezultat = { eroare?: string; gata?: number } | null

export async function incearca(f: () => Promise<void>): Promise<Rezultat> {
  try {
    await f()
    return { gata: Date.now() }
  } catch (e) {
    if (e instanceof Eroare) return { eroare: e.message }
    throw e
  }
}
export async function sauNegasit<T>(p: Promise<T>): Promise<T> {
  try { return await p } catch (e) {
    if (e instanceof Eroare && e.cod === 'negasit') notFound()
    throw e
  }
}
export const txt = (f: FormData, nume: string) => String(f.get(nume) ?? '')
export const gol = (v: string) => v.trim() || null
/** Un câmp numeric: gol înseamnă null, iar un text care nu e număr oprește salvarea. */
export function numar(f: FormData, nume: string, eticheta: string, parse: (t: string) => number | null = parseSutimi): number | null {
  const v = txt(f, nume).trim()
  if (!v) return null
  const n = parse(v)
  if (n === null) throw new Eroare(`${eticheta}: „${v}” nu este un număr valid. Scrie, de exemplu, 1.234,50.`)
  return n
}

/** Poza din formular, curățată și păstrată; întoarce adresa ei sau undefined când nu s-a ales niciuna. */
export async function pozaDin(f: FormData, privata = false): Promise<(() => Promise<string>) | undefined> {
  const poza = f.get('poza')
  if (!(poza instanceof File) || !poza.size) return undefined
  if (poza.size > 8_000_000) throw new Eroare('Poza este prea mare. Alege una sub 8 MB.')
  const date = await pregatesteImagine(Buffer.from(await poza.arrayBuffer())).catch(() => { throw new Eroare('Fișierul ales nu este o poză JPG, PNG sau WebP.') })
  return async () => `/imagini/${(await db.insert(imagini).values({ tip: 'image/jpeg', date, privata }).returning({ id: imagini.id }))[0]!.id}`
}
export const intreg = (t: string) => (/^\d{1,6}$/.test(t.replace(/\./g, '')) ? Number(t.replace(/\./g, '')) : null)
