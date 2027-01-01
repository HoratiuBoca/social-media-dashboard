import { eq } from 'drizzle-orm'
import { db, imagini } from '@/db'
import { esteUuid } from '@/servicii/comun'

/** Pozele plăcilor apar și pe oferta clientului, deci nu cer cont; adresa nu se poate ghici. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [i] = esteUuid(id) ? await db.select().from(imagini).where(eq(imagini.id, id)) : []
  if (!i) return new Response('Imaginea nu există.', { status: 404 })
  return new Response(new Uint8Array(i.date), { headers: { 'Content-Type': i.tip, 'Cache-Control': 'public, max-age=31536000, immutable' } })
}
