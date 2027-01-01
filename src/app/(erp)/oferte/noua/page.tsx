import type { Metadata } from 'next'
import { actCreeaza } from '@/actions/oferte'
import { Alege, Camp } from '@/components/campuri'
import { Formular } from '@/components/Formular'
import { cereUtilizator } from '@/lib/sesiune'
import { listaClienti } from '@/servicii/clienti'

export const metadata: Metadata = { title: 'Ofertă nouă' }
export default async function OfertaNoua() {
  await cereUtilizator()
  const clienti = await listaClienti()
  return (
    <div className="max-w-3xl"><h1>Ofertă nouă</h1>
      <Formular actiune={actCreeaza} buton="Începe oferta" className="mt-10">
        <Camp eticheta="Lucrarea" name="titlu" placeholder="de exemplu, Scară interioară" required autoFocus />
        <div className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
          <Alege eticheta="Client existent" name="clientId" defaultValue=""><option value="">Alege din listă</option>{clienti.map((c) => <option key={c.id} value={c.id}>{c.nume}</option>)}</Alege>
          <div className="grid gap-5"><Camp eticheta="Sau client nou" name="clientNou" /><Camp eticheta="Telefon" name="telefon" type="tel" /><Alege eticheta="Tip" name="fel"><option value="persoana">Persoană fizică</option><option value="firma">Firmă</option></Alege></div>
        </div>
      </Formular>
    </div>
  )
}
