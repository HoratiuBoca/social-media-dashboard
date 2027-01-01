'use client'
import { startTransition, useActionState, useEffect, useRef, type ReactNode } from 'react'
import type { Rezultat } from '@/actions/baza'

type Props = {
  actiune: (r: Rezultat, f: FormData) => Promise<Rezultat>
  children: ReactNode
  buton: string
  confirmare?: string
  className?: string
  goleste?: boolean
  alaturi?: ReactNode
  secundar?: boolean
  asteapta?: string
}
/** Trimite formularul fără să piardă ce s-a scris dacă salvarea e refuzată. */
export function Formular({ actiune, children, buton, confirmare = 'Salvat', className, goleste, alaturi, secundar, asteapta = 'Se salvează…' }: Props) {
  const [stare, trimite, inLucru] = useActionState(actiune, null)
  const ref = useRef<HTMLFormElement>(null)
  useEffect(() => { if (stare?.gata && goleste) ref.current?.reset() }, [stare, goleste])
  return (
    <form ref={ref} className={className} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => trimite(f)) }}>
      {children}
      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
        <button className={`buton ${secundar ? '' : 'buton-rosu'}`} disabled={inLucru}>{buton}</button>
        {alaturi}
        <p role="status" className="text-[0.95rem]">{inLucru ? asteapta : stare?.eroare ? <Problema>{stare.eroare}</Problema> : stare?.gata ? <span className="text-stins">{confirmare}</span> : null}</p>
      </div>
    </form>
  )
}
export const Problema = ({ children }: { children: ReactNode }) => (
  <span className="inline-flex items-baseline gap-2"><span aria-hidden className="semn border-rosu bg-rosu" />{children}</span>
)
