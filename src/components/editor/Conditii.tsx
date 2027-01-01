'use client'
import { actConditii } from '@/actions/oferte'
import { Alege, Camp } from '@/components/campuri'
import { Formular } from '@/components/Formular'
import { formatCurs, scrieSutimi } from '@/lib/numere'
import type { OfertaEditor } from './Editor'

/** Prețurile se refac pe server, din foaia salvată. De aceea salvăm întâi ce e pe ecran. */
export function Conditii({ o, clienti, salveaza }: { o: OfertaEditor; clienti: { id: string; nume: string }[]; salveaza: () => Promise<number | null> }) {
  return (
    <details>
      <summary><span className="block text-stins">Client și condiții</span><span className="block font-medium">{clienti.find((c) => c.id === o.clientId)?.nume}</span><span className="block text-[0.95rem] text-stins">Prețuri în {o.moneda}, {o.preturiCuTva ? 'cu' : 'fără'} TVA. 1 EUR = {formatCurs(o.curs)} lei</span><span className="legatura mt-2 inline-block">Schimbă</span></summary>
      <Formular buton="Refă prețurile" secundar className="mt-5" actiune={async (r, f) => {
        const rev = await salveaza()
        return rev === null ? { eroare: 'Ultimele modificări nu s-au salvat, deci prețurile au rămas la fel.' } : actConditii(o.id, rev, r, f)
      }}>
        <div className="grid grid-cols-2 gap-x-5 gap-y-4">
          <Alege eticheta="Client" name="clientId" defaultValue={o.clientId} className="col-span-2">{clienti.map((c) => <option key={c.id} value={c.id}>{c.nume}</option>)}</Alege>
          <Alege eticheta="Monedă" name="moneda" defaultValue={o.moneda}><option>RON</option><option>EUR</option></Alege>
          <Camp eticheta="Lei pentru un euro" name="curs" inputMode="decimal" defaultValue={formatCurs(o.curs)} />
          <Alege eticheta="Prețuri pe linii" name="tva" defaultValue={o.preturiCuTva ? 'inclus' : 'fara'}><option value="fara">fără TVA</option><option value="inclus">cu TVA</option></Alege>
          <Camp eticheta="TVA, %" name="cotaTva" inputMode="decimal" defaultValue={scrieSutimi(o.cotaTvaBp)} />
        </div>
      </Formular>
    </details>
  )
}
