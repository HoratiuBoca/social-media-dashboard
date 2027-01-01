import { headers } from 'next/headers'
import { renderToBuffer } from '@react-pdf/renderer'
import { EtichetePdf } from '@/lib/pdf/Etichete'
import { raspunsEroare } from '@/lib/pdf/raspuns'
import { cereUtilizator } from '@/lib/sesiune'
import { codDinText } from '@/lib/stoc'
import { cere, negasit } from '@/servicii/comun'
import { listaStoc } from '@/servicii/stoc'

export async function GET(r: Request) {
  const u = await cereUtilizator()
  try {
    cere(u, 'stoc')
    const p = new URL(r.url).searchParams
    const coduri = (p.get('coduri') ?? '').split(',').slice(0, 200).map(codDinText).filter((c) => c !== null)
    const placi = coduri.length ? await listaStoc(u, { coduri }) : []
    if (!placi.length) throw negasit('Nu am găsit nicio bucată pentru etichete.')
    const h = await headers()
    const baza = process.env.ADRESA_PUBLICA || `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('x-forwarded-host') ?? h.get('host')}`
    const ordine = new Map(coduri.map((c, i) => [c, i]))
    const etichete = placi.sort((a, b) => ordine.get(a.cod)! - ordine.get(b.cod)!).map((x) => ({ ...x, adresa: `${baza}/s/${x.cod}` }))
    const pdf = await renderToBuffer(<EtichetePdf etichete={etichete} a4={p.get('coala') === 'a4'} />)
    return new Response(new Uint8Array(pdf), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline; filename="Etichete.pdf"', 'Cache-Control': 'private, no-store' } })
  } catch (e) {
    return raspunsEroare(e)
  }
}
