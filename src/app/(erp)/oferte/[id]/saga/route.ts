import { raspunsEroare } from '@/lib/pdf/raspuns'
import { cereUtilizator } from '@/lib/sesiune'
import { fisierSaga } from '@/servicii/oferte'

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await cereUtilizator()
  try {
    const f = await fisierSaga(u, (await params).id)
    return new Response(f.xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Content-Disposition': `attachment; filename="${f.numeFisier}"`, 'Cache-Control': 'private, no-store' } })
  } catch (e) { return raspunsEroare(e) }
}
