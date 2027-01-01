'use client'
import { startTransition, useActionState } from 'react'
import { actBlocheaza } from '@/actions/lucrari'
import { Camp } from '@/components/campuri'
import { Problema } from '@/components/Formular'
import { numara } from '@/lib/numere'

/** Concediu colectiv, revizie, zi liberă. Spune pe loc ce rămâne de mutat. */
export function Blocheaza({ azi }: { azi: string }) {
  const [r, trimite, lucreaza] = useActionState(actBlocheaza, null)
  return (
    <form className="mt-5" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => trimite(f)) }}>
      <div className="grid grid-cols-2 gap-x-6 gap-y-4"><Camp eticheta="Din ziua" name="dela" type="date" min={azi} required /><Camp eticheta="Până în ziua" name="panaLa" type="date" min={azi} ajutor="Gol pentru o singură zi" /><Camp eticheta="Motiv" name="motiv" className="col-span-2" /></div>
      <div className="mt-5 flex flex-wrap items-center gap-4"><button className="buton" disabled={lucreaza}>Blochează</button><p role="status">{r?.eroare ? <Problema>{r.eroare}</Problema> : r?.gata ? <span className="text-stins">{r.cad ? `Blocată. ${numara(r.cad, 'sarcină cade', 'sarcini cad')} în perioada asta și ${r.cad === 1 ? 'trebuie mutată' : 'trebuie mutate'}.` : 'Blocată'}</span> : null}</p></div>
    </form>
  )
}
