import { raspunsProcesVerbal } from '@/lib/pdf/raspuns'
import { cereUtilizator } from '@/lib/sesiune'
import { procesulVerbal } from '@/servicii/sarcini'

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const [u, { id }] = await Promise.all([cereUtilizator(), params])
  return raspunsProcesVerbal(() => procesulVerbal({ u, lucrareId: id }))
}
