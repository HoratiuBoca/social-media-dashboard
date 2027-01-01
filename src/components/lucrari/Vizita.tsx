'use client'
import { startTransition, useActionState, useState } from 'react'
import { actVizita } from '@/actions/lucrari'
import { Text } from '@/components/campuri'
import { Problema } from '@/components/Formular'

export function Vizita({ cheie, sarcinaId, dela, ora, raspuns }: { cheie: string; sarcinaId: string; dela: string; ora: string; raspuns: '' | 'confirmata' | 'alta_zi' }) {
  const [alta, setAlta] = useState(false)
  const [r, trimite, lucreaza] = useActionState(actVizita.bind(null, cheie, sarcinaId, dela, ora), null)
  const spune = (raspuns: string, mesaj = '') => { const f = new FormData(); f.set('raspuns', raspuns); f.set('mesaj', mesaj); startTransition(() => trimite(f)) }
  return (
    <div className="mt-8">
      {!alta ? <div className="flex flex-wrap gap-3">{raspuns !== 'confirmata' && <button type="button" className="buton buton-rosu min-h-14 px-8 text-lg" disabled={lucreaza} onClick={() => spune('confirmata')}>Confirm ziua</button>}<button type="button" className="buton min-h-14 px-6 text-lg" disabled={lucreaza} onClick={() => setAlta(true)}>{raspuns === 'alta_zi' ? 'Scriu din nou' : 'Nu pot atunci'}</button></div>
        : <form className="max-w-xl" onSubmit={(e) => { e.preventDefault(); spune('alta_zi', String(new FormData(e.currentTarget).get('mesaj'))); setAlta(false) }}><Text eticheta="Când v-ar fi bine?" name="mesaj" rows={2} required maxLength={500} autoFocus /><div className="mt-5 flex gap-3"><button className="buton buton-rosu" disabled={lucreaza}>Trimiteți</button><button type="button" className="buton" onClick={() => setAlta(false)}>Înapoi</button></div></form>}
      {r?.eroare && <p role="alert" className="mt-4"><Problema>{r.eroare}</Problema></p>}
    </div>
  )
}
