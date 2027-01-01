import type { ReactNode } from 'react'
import type { Rezultat } from '@/actions/baza'
import { Alege, Camp, Text } from '@/components/campuri'
import { Formular } from '@/components/Formular'
import { NUME_FEL_SARCINA, FELURI_SARCINA } from '@/lib/program'

export type Om = { id: string; nume: string }
type Date_ = { nume: string; dela: string; zile: number; ora: string; oraPana: string; utilajId: string | null; oameni: Om[]; note: string; fel: string }
type Props = { actiune: (r: Rezultat, f: FormData) => Promise<Rezultat>; s?: Date_; utilaje: Om[]; oameni: Om[]; azi: string; alaturi?: ReactNode }

/** Aceleași câmpuri în fișa lucrării și în calendar. Fără sarcină, adaugă una nouă. */
export function FormSarcina({ actiune, s, utilaje, oameni, azi, alaturi }: Props) {
  return (
    <Formular actiune={actiune} buton={s ? 'Salvează' : 'Adaugă'} confirmare={s ? 'Salvat' : 'Adăugată'} secundar={!s} goleste={!s} alaturi={alaturi}>
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-6">
        <Camp eticheta="Ce se face" name="nume" defaultValue={s?.nume} required className={s ? 'sm:col-span-6' : 'sm:col-span-4'} />
        {!s && <Alege eticheta="Fel" name="fel" defaultValue="atelier" className="sm:col-span-2">{FELURI_SARCINA.map((f) => <option key={f} value={f}>{NUME_FEL_SARCINA[f]}</option>)}</Alege>}
        <Camp eticheta="Din ziua" name="dela" type="date" defaultValue={s?.dela ?? azi} min={s && s.dela < azi ? s.dela : azi} required className="sm:col-span-3" /><Camp eticheta="Zile lucrătoare" name="zile" inputMode="numeric" defaultValue={s?.zile ?? 1} required className="sm:col-span-3" />
        <div className="grid grid-cols-2 gap-x-6 sm:col-span-6"><Camp eticheta="De la ora" name="ora" type="time" defaultValue={s?.ora} /><Camp eticheta="Până la ora" name="oraPana" type="time" defaultValue={s?.oraPana} /></div>
        {utilaje.length > 0 && <Alege eticheta="Utilaj" name="utilajId" defaultValue={s?.utilajId ?? ''} className="sm:col-span-6"><option value="">Fără utilaj</option>{utilaje.map((m) => <option key={m.id} value={m.id}>{m.nume}</option>)}</Alege>}
        <Oameni oameni={oameni} alesi={s?.oameni.map((o) => o.id) ?? []} className="sm:col-span-6" />
        <Text eticheta="Notă pentru cine lucrează" name="note" rows={2} defaultValue={s?.note} className="sm:col-span-6" />
      </div>
    </Formular>
  )
}
export const Oameni = ({ oameni, alesi, className = '' }: { oameni: Om[]; alesi: string[]; className?: string }) => (
  <fieldset className={className}><legend className="eticheta">Cine</legend>
    <div className="mt-2 flex flex-wrap gap-2">{oameni.map((o) => <label key={o.id} className="border border-linie-tare px-3 py-1.5 has-checked:border-text has-checked:bg-text has-checked:text-fond has-focus-visible:outline-2 has-focus-visible:outline-offset-2"><input type="checkbox" name="oameni" value={o.id} defaultChecked={alesi.includes(o.id)} className="sr-only" />{o.nume}</label>)}</div>
  </fieldset>
)
