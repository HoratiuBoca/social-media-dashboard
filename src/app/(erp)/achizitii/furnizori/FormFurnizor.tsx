import { actFurnizor } from '@/actions/achizitii'
import { Alege, Bifa, Camp, Text } from '@/components/campuri'
import { Formular } from '@/components/Formular'
import type { furnizori } from '@/db'

export const FormFurnizor = ({ f }: { f?: typeof furnizori.$inferSelect }) => (
  <Formular actiune={actFurnizor.bind(null, f?.id ?? null)} buton={f ? 'Salvează' : 'Adaugă furnizorul'} secundar={!!f}>
    <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
      <Camp eticheta="Nume" name="nume" defaultValue={f?.nume} required autoFocus={!f} className="sm:col-span-2" />
      <Camp eticheta="Cod fiscal" name="cif" defaultValue={f?.cif} /><Camp eticheta="Țara" name="tara" defaultValue={f?.tara} />
      <Camp eticheta="Adresă" name="adresa" defaultValue={f?.adresa} className="sm:col-span-2" />
      <Camp eticheta="Persoană de contact" name="contact" defaultValue={f?.contact} /><Camp eticheta="Telefon" name="telefon" type="tel" defaultValue={f?.telefon} />
      <Camp eticheta="Email" name="email" type="email" defaultValue={f?.email} /><Alege eticheta="Moneda" name="moneda" defaultValue={f?.moneda ?? 'EUR'}><option>EUR</option><option>RON</option></Alege>
      <Camp eticheta="Cod în Saga" name="codSaga" defaultValue={f?.codSaga} />{f ? <Bifa eticheta="Lucrăm cu el" name="activ" defaultChecked={f.activ} className="self-end pb-2" /> : <span />}
      <Text eticheta="Note" name="note" rows={3} defaultValue={f?.note} className="sm:col-span-2" />
    </div>
  </Formular>
)
