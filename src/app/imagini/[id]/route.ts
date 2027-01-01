import { eq } from 'drizzle-orm'
import sharp from 'sharp'
import { db, imagini } from '@/db'
import { utilizatorCurent } from '@/lib/sesiune'
import { esteUuid } from '@/servicii/comun'

/** Pozele plăcilor apar și pe oferta clientului, deci nu cer cont; adresa nu se poate ghici. Cele făcute la clienți cer cont. */
export async function GET(r: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [i] = esteUuid(id) ? await db.select().from(imagini).where(eq(imagini.id, id)) : []
  if (!i || (i.privata && !(await utilizatorCurent()))) return new Response('Imaginea nu există.', { status: 404 })
  // Varianta mică e pentru ecranele cu multe plăci, citite de pe telefon.
  const date = new URL(r.url).searchParams.has('mic') ? await sharp(i.date).resize(420, 420, { fit: 'inside', withoutEnlargement: true }).toBuffer() : i.date
  return new Response(new Uint8Array(date), { headers: { 'Content-Type': i.tip, 'Cache-Control': i.privata ? 'private, max-age=86400' : 'public, max-age=31536000, immutable' } })
}
