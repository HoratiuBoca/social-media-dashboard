import 'server-only'
import { notFound } from 'next/navigation'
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
