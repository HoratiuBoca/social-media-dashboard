import { cerePagina } from '@/lib/sesiune'

export default async function DoarVanzari({ children }: { children: React.ReactNode }) {
  await cerePagina('vanzari')
  return children
}
