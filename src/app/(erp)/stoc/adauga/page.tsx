import type { Metadata } from 'next'
import { actAdaugaStoc } from '@/actions/stoc'
import { Alege, Bifa, Camp, Text } from '@/components/campuri'
import { Formular } from '@/components/Formular'
import { poate } from '@/lib/drepturi'
import { cerePagina } from '@/lib/sesiune'
import { listaFurnizori } from '@/servicii/achizitii'
import { pietreCatalog } from '@/servicii/catalog'
import { listaDepozite } from '@/servicii/stoc'

export const metadata: Metadata = { title: 'Adaugă în stoc' }
export default async function Adauga() {
  const u = await cerePagina('stoc')
  const [pietre, depozite, furnizori] = await Promise.all([pietreCatalog(), listaDepozite(), listaFurnizori()])
  return (
    <div className="max-w-3xl">
      <h1>Adaugă în stoc</h1>
      <p className="mt-3 text-stins">Pentru marfa pe care o aveți deja în curte. Ce vine de la furnizor intră mai ușor prin recepția comenzii.</p>
      <Formular actiune={actAdaugaStoc} buton="Adaugă și fă etichetele" className="mt-10">
        <div className="grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-4">
          <Alege eticheta="Piatra" name="variantaId" required defaultValue="" className="col-span-2"><option value="">Alege din catalog</option>{pietre.map((v) => <option key={v.id} value={v.id}>{v.nume}</option>)}</Alege>
          <Alege eticheta="Ce este" name="fel" className="col-span-2"><option value="placa">Plăci întregi, fiecare cu codul ei</option><option value="rest">Resturi, fiecare cu codul lui</option><option value="dale">Dale identice, un cod pe palet</option></Alege>
          <Camp eticheta="Lungime, cm" name="lungime" inputMode="decimal" required /><Camp eticheta="Lățime, cm" name="latime" inputMode="decimal" required /><Camp eticheta="Bucăți" name="bucati" inputMode="numeric" defaultValue="1" required />
          <Camp eticheta="Bloc sau lot" name="lot" />
          <Alege eticheta="Depozit" name="depozitId" className="col-span-2">{depozite.map((d) => <option key={d.id} value={d.id}>{d.nume}</option>)}</Alege><Camp eticheta="Raft sau loc" name="raft" className="col-span-2" />
          <Alege eticheta="Furnizor" name="furnizorId" defaultValue="" className="col-span-2"><option value="">Nu știu</option>{furnizori.map((f) => <option key={f.id} value={f.id}>{f.nume}</option>)}</Alege>
          {poate(u.rol, 'costuri') ? <Camp eticheta="Cost, lei pe mp" name="cost" inputMode="decimal" /> : <span />}
          <Bifa eticheta="În consignație" name="consignatie" className="self-end pb-2" />
          <Text eticheta="Defecte" name="defecte" rows={2} className="col-span-2 sm:col-span-4" />
        </div>
      </Formular>
    </div>
  )
}
