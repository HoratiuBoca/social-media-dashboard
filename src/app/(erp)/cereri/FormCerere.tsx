import { actCerere } from '@/actions/clienti'
import { Alege, Camp, Text } from '@/components/campuri'
import { Formular } from '@/components/Formular'
import type { cereri } from '@/db'
import { scrieSutimi } from '@/lib/numere'
import { SURSE } from '@/servicii/cereri'

export function FormCerere({ c, clienti }: { c?: typeof cereri.$inferSelect; clienti: { id: string; nume: string }[] }) {
  return (
    <Formular actiune={actCerere.bind(null, c?.id ?? null)} buton={c ? 'Salvează cererea' : 'Adaugă cererea'} secundar={!!c}>
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <Camp eticheta="Nume" name="nume" defaultValue={c?.nume} required autoFocus={!c} />
        <Camp eticheta="Telefon" name="telefon" type="tel" defaultValue={c?.telefon} />
        <Camp eticheta="Email" name="email" type="email" defaultValue={c?.email} />
        <Alege eticheta="De unde a aflat de noi" name="sursa" defaultValue={c?.sursa ?? ''}><option value="">Nu știm</option>{SURSE.map((s) => <option key={s}>{s}</option>)}</Alege>
        <Text eticheta="Ce lucrare vrea" name="lucrare" defaultValue={c?.lucrare} className="sm:col-span-2" ajutor="Primul rând devine titlul ofertei." />
        <Camp eticheta="Valoare estimată, lei" name="valoare" inputMode="decimal" defaultValue={c?.valoareBani == null ? '' : scrieSutimi(c.valoareBani)} />
        <Camp eticheta="Sună din nou pe" name="revenireLa" type="date" defaultValue={c?.revenireLa ?? ''} />
        <Alege eticheta="Client existent" name="clientId" defaultValue={c?.clientId ?? ''} className="sm:col-span-2"><option value="">Persoană nouă</option>{clienti.map((x) => <option key={x.id} value={x.id}>{x.nume}</option>)}</Alege>
      </div>
    </Formular>
  )
}
