import { actClient } from '@/actions/clienti'
import { Alege, Camp, Text } from '@/components/campuri'
import { Formular } from '@/components/Formular'
import type { clienti } from '@/db'

export function FormClient({ c, niveluri, poateNivel }: { c?: typeof clienti.$inferSelect; niveluri: { id: string; nume: string }[]; poateNivel: boolean }) {
  return (
    <Formular actiune={actClient.bind(null, c?.id ?? null)} buton={c ? 'Salvează datele' : 'Adaugă clientul'} secundar={!!c}>
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <Camp eticheta="Nume" name="nume" defaultValue={c?.nume} required className="sm:col-span-2" autoFocus={!c} />
        <Alege eticheta="Tip" name="fel" defaultValue={c?.fel ?? 'firma'}><option value="firma">Firmă</option><option value="persoana">Persoană fizică</option></Alege>
        {poateNivel
          ? <Alege eticheta="Nivel de preț" name="nivelId" defaultValue={c?.nivelId}>{niveluri.map((n) => <option key={n.id} value={n.id}>{n.nume}</option>)}</Alege>
          : <div><span className="eticheta">Nivel de preț</span><p className="py-2">{niveluri.find((n) => n.id === c?.nivelId)?.nume ?? niveluri[0]?.nume}</p></div>}
        <Camp eticheta="Cod fiscal" name="cif" defaultValue={c?.cif} ajutor="Doar pentru firme" />
        <Camp eticheta="Registrul Comerțului" name="regCom" defaultValue={c?.regCom} />
        <Camp eticheta="Persoană de contact" name="contact" defaultValue={c?.contact} />
        <Camp eticheta="Telefon" name="telefon" type="tel" defaultValue={c?.telefon} />
        <Camp eticheta="Email" name="email" type="email" defaultValue={c?.email} />
        <Camp eticheta="Cod în Saga" name="codSaga" defaultValue={c?.codSaga} />
        <Camp eticheta="Adresă" name="adresa" defaultValue={c?.adresa} className="sm:col-span-2" />
        <Camp eticheta="Localitate" name="localitate" defaultValue={c?.localitate} />
        <Camp eticheta="Județ" name="judet" defaultValue={c?.judet} />
        <Text eticheta="Note interne" name="note" defaultValue={c?.note} className="sm:col-span-2" />
      </div>
    </Formular>
  )
}
