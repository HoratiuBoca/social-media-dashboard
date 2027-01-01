import { Antet } from '@/components/Antet'
import { poate, type Drept } from '@/lib/drepturi'
import { cereUtilizator } from '@/lib/sesiune'

const PAGINI: [string, string, ...Drept[]][] = [
  ['/', 'Azi'], ['/cereri', 'Cereri', 'vanzari'], ['/oferte', 'Oferte', 'vanzari'], ['/lucrari', 'Lucrări', 'lucrari', 'vanzari'], ['/program', 'Program', 'lucrari', 'vanzari'], ['/clienti', 'Clienți', 'vanzari'], ['/catalog', 'Catalog', 'vanzari', 'stoc'],
  ['/stoc', 'Stoc', 'vanzari', 'taiere'], ['/achizitii', 'Achiziții', 'stoc'],
]
export default async function Erp({ children }: { children: React.ReactNode }) {
  const u = await cereUtilizator()
  return <><Antet nume={u.nume} pagini={PAGINI.filter(([, , ...d]) => !d.length || d.some((x) => poate(u.rol, x))).map(([h, n]) => [h, n] as const)} cont={poate(u.rol, 'setari') ? [['/setari', 'Setări'], ['/setari/program', 'Utilaje și fluxuri']] : []} /><main className="pagina">{children}</main></>
}
