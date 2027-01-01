import { actProdus } from '@/actions/catalog'
import { Alege, Bifa, Camp } from '@/components/campuri'
import { CampPoza } from '@/components/CampPoza'
import { Formular } from '@/components/Formular'
import type { produse } from '@/db'

const UM = { MP: 'metru pătrat (MP)', ML: 'metru liniar (ML)', BUC: 'bucată (BUC)', ORA: 'oră' }
export function FormProdus({ p, categorii }: { p?: typeof produse.$inferSelect; categorii: string[] }) {
  return (
    <Formular actiune={actProdus.bind(null, p?.id ?? null)} buton={p ? 'Salvează' : 'Adaugă și pune prețuri'} secundar={!!p}>
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <Camp eticheta="Nume" name="nume" defaultValue={p?.nume} required className="sm:col-span-2" autoFocus={!p} />
        <Alege eticheta="Ce este" name="fel" defaultValue={p?.fel ?? 'material'}><option value="material">Piatră</option><option value="serviciu">Serviciu</option><option value="produs">Alt produs</option></Alege>
        <Alege eticheta="Se vinde la" name="unitate" defaultValue={p?.unitate ?? 'MP'}>{Object.entries(UM).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</Alege>
        <Camp eticheta="Categorie" name="categorie" defaultValue={p?.categorie} list="categorii" required />
        <datalist id="categorii">{categorii.map((c) => <option key={c} value={c} />)}</datalist>
        <CampPoza eticheta="Poza plăcii" name="poza" ajutor="sub 8 MB" />
        {p && <Bifa eticheta="Apare în oferte" name="activ" defaultChecked={p.activ} />}
      </div>
    </Formular>
  )
}
