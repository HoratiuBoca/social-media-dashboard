'use client'
import { useActionState } from 'react'
import type { Rezultat } from '@/actions/baza'
import { Problema } from '@/components/Formular'

export function Actiune({ actiune, children }: { actiune: () => Promise<Rezultat>; children: string }) {
  const [r, trimite, lucreaza] = useActionState(actiune, null)
  return <form action={trimite}><button className="buton w-full" disabled={lucreaza}>{children}</button>{r?.eroare && <p role="alert" className="mt-2 text-sm"><Problema>{r.eroare}</Problema></p>}</form>
}
