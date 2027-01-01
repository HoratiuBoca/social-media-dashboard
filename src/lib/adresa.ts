import 'server-only'
import { headers } from 'next/headers'

/** Adresa publică a aplicației, pentru linkurile trimise clienților. */
export async function adresaPublica() {
  const h = await headers()
  return process.env.ADRESA_PUBLICA || `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('x-forwarded-host') ?? h.get('host')}`
}
/** Numărul pentru wa.me, sau null când nu pare un telefon. */
export const numarWhatsApp = (telefon: string) => {
  const n = telefon.replace(/\D/g, '').replace(/^00/, '').replace(/^0/, '40')
  return n.length >= 10 ? n : null
}
