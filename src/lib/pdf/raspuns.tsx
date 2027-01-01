import 'server-only'
import { renderToBuffer } from '@react-pdf/renderer'
import { inArray } from 'drizzle-orm'
import { db, imagini, type ProcesVerbal } from '@/db'
import type { DocumentOferta } from '@/lib/oferta/document'
import { Eroare } from '@/servicii/comun'
import type { Semnatura } from '@/servicii/oferte'
import { citesteSetari } from '@/servicii/setari'
import { OfertaPdf } from './OfertaPdf'
import { ProcesVerbalPdf } from './ProcesVerbalPdf'

export async function raspunsPdf(f: () => Promise<{ document: DocumentOferta; semnatura: Semnatura | null; proba?: boolean }>) {
  try {
    const { document: d, semnatura, proba = false } = await f()
    const pietre = [...new Map(d.corp.pachete.flatMap((p) => p.linii).filter((l) => l.variantaId && d.poze[l.variantaId]).map((l) => [d.poze[l.variantaId!]!.replace('/imagini/', ''), l.descriere])).entries()].slice(0, 3)
    const gasite = pietre.length ? new Map((await db.select().from(imagini).where(inArray(imagini.id, pietre.map(([id]) => id)))).map((i) => [i.id, i.date])) : new Map<string, Buffer>()
    const poze = pietre.flatMap(([id, nume]) => (gasite.has(id) ? [{ nume, data: gasite.get(id)! }] : []))
    const pdf = await renderToBuffer(<OfertaPdf d={d} semnatura={semnatura} poze={poze} proba={proba} />)
    return new Response(new Uint8Array(pdf), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${d.act ? 'Act aditional' : 'Oferta'} ${d.numar}.pdf"`, 'Cache-Control': 'private, no-store' } })
  } catch (e) {
    return raspunsEroare(e)
  }
}
export function raspunsEroare(e: unknown) {
  if (!(e instanceof Eroare)) throw e
  return new Response(e.message, { status: e.cod === 'negasit' ? 404 : e.cod === 'interzis' ? 403 : 422, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
export async function raspunsProcesVerbal(f: () => Promise<ProcesVerbal>) {
  try {
    const [pv, firma] = await Promise.all([f(), citesteSetari()])
    const pdf = await renderToBuffer(<ProcesVerbalPdf pv={pv} firma={firma} />)
    return new Response(new Uint8Array(pdf), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="Proces-verbal ${pv.lucrare}.pdf"`, 'Cache-Control': 'private, no-store' } })
  } catch (e) {
    return raspunsEroare(e)
  }
}
