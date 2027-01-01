import { cereUtilizator } from '@/lib/sesiune'
import { raspunsPdf } from '@/lib/pdf/raspuns'
import { documentIntern } from '@/servicii/oferte'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await cereUtilizator()
  const { id } = await params
  const v = new URL(req.url).searchParams.get('v')
  return raspunsPdf(() => documentIntern(u, id, v && /^\d{1,4}$/.test(v) ? Number(v) : undefined))
}
