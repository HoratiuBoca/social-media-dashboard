import { renderToBuffer } from '@react-pdf/renderer'
import { ComandaPdf } from '@/lib/pdf/ComandaPdf'
import { raspunsEroare } from '@/lib/pdf/raspuns'
import { cereUtilizator } from '@/lib/sesiune'
import { fisaComanda } from '@/servicii/achizitii'
import { cere } from '@/servicii/comun'
import { citesteSetari } from '@/servicii/setari'

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await cereUtilizator()
  try {
    cere(u, 'achizitii')
    const [c, firma] = await Promise.all([fisaComanda(u, (await params).id), citesteSetari()])
    const pdf = await renderToBuffer(<ComandaPdf c={c} firma={firma} />)
    return new Response(new Uint8Array(pdf), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${c.numar}.pdf"`, 'Cache-Control': 'private, no-store' } })
  } catch (e) {
    return raspunsEroare(e)
  }
}
