'use client'
import { useActionState, useRef } from 'react'
import type { Rezultat } from '@/actions/baza'
import { Problema } from '@/components/Formular'

type Props = { actiune: () => Promise<Rezultat>; children: string; mic?: boolean; intreaba?: string }
/** Un buton care face un singur lucru. `intreaba` cere confirmare înaintea pașilor care nu se întorc. */
export function Actiune({ actiune, children, mic, intreaba }: Props) {
  const [r, trimite, lucreaza] = useActionState(actiune, null)
  const dialog = useRef<HTMLDialogElement>(null)
  const clasa = `buton ${mic ? 'buton-mic' : 'w-full'}`
  return (
    <form action={trimite}>
      {intreaba ? <button type="button" className={clasa} disabled={lucreaza} onClick={() => dialog.current?.showModal()}>{children}</button> : <button className={clasa} disabled={lucreaza}>{children}</button>}
      {r?.eroare && <p role="alert" className="mt-2 text-sm"><Problema>{r.eroare}</Problema></p>}
      {intreaba && (
        <dialog ref={dialog} aria-label={children} className="m-auto w-[min(28rem,calc(100vw-2rem))] border border-linie-tare bg-fond p-6">
          <p className="text-lg">{intreaba}</p>
          <div className="mt-6 flex gap-3"><button className="buton buton-rosu" onClick={() => dialog.current?.close()}>{children}</button><button type="button" className="buton" onClick={() => dialog.current?.close()}>Renunță</button></div>
        </dialog>
      )}
    </form>
  )
}
