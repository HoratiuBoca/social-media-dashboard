import { raspunsProcesVerbal } from '@/lib/pdf/raspuns'
import { procesulVerbal } from '@/servicii/sarcini'

export async function GET(_: Request, { params }: { params: Promise<{ cheie: string }> }) {
  const { cheie } = await params
  return raspunsProcesVerbal(() => procesulVerbal({ cheie }))
}
