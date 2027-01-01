import { Antet } from '@/components/Antet'
import { poate } from '@/lib/drepturi'
import { cereUtilizator } from '@/lib/sesiune'

export default async function Erp({ children }: { children: React.ReactNode }) {
  const u = await cereUtilizator()
  return <><Antet nume={u.nume} setari={poate(u.rol, 'setari')} /><main className="pagina">{children}</main></>
}
