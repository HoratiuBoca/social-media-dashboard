import { Antet } from '@/components/Antet'
import { poate, type Drept } from '@/lib/drepturi'
import { cereUtilizator } from '@/lib/sesiune'

const PAGINI: [string, string, Drept?][] = [
  ['/', 'Azi'], ['/cereri', 'Cereri', 'vanzari'], ['/oferte', 'Oferte', 'vanzari'], ['/clienti', 'Clienți', 'vanzari'], ['/catalog', 'Catalog'], ['/stoc', 'Stoc'], ['/achizitii', 'Achiziții', 'stoc'], ['/setari', 'Setări', 'setari'],
]
export default async function Erp({ children }: { children: React.ReactNode }) {
  const u = await cereUtilizator()
  return <><Antet nume={u.nume} pagini={PAGINI.filter(([, , d]) => !d || poate(u.rol, d)).map(([h, n]) => [h, n] as const)} /><main className="pagina">{children}</main></>
}
