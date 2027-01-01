import { redirect } from 'next/navigation'
import { cereUtilizator } from '@/lib/sesiune'
import { codDinText } from '@/lib/stoc'

/** Adresa din codul QR. Cere cont, apoi deschide fișa bucății. */
export async function GET(_: Request, { params }: { params: Promise<{ cod: string }> }) {
  const cod = codDinText((await params).cod)
  await cereUtilizator(cod ? `/stoc/${cod}` : undefined)
  redirect(cod ? `/stoc/${cod}` : '/stoc')
}
