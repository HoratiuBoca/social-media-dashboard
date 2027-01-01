import { raspunsPdf } from '@/lib/pdf/raspuns'
import { documentPublic } from '@/servicii/oferte'

export async function GET(_: Request, { params }: { params: Promise<{ cheie: string }> }) {
  const { cheie } = await params
  return raspunsPdf(() => documentPublic(cheie))
}
