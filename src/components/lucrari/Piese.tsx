'use client'
import { useOptimistic, useState, useTransition } from 'react'
import { actBifeaza } from '@/actions/lucrari'
import { Problema } from '@/components/Formular'
import type { PachetLucru } from '@/lib/oferta/lucru'
import { masuri, muchiiText } from './FisaDeLucru'

/** Piesele de bifat, cu rânduri destul de înalte pentru o mână cu mănușă. */
export function Piese({ id, fisa, bifate, poate }: { id: string; fisa: PachetLucru[]; bifate: string[]; poate: boolean }) {
  const [alese, schimba] = useOptimistic(bifate, (l: string[], x: { cheie: string; da: boolean }) => (x.da ? [...l, x.cheie] : l.filter((c) => c !== x.cheie)))
  const [eroare, setEroare] = useState('')
  const [, porneste] = useTransition()
  const pune = (cheie: string, da: boolean) => porneste(async () => {
    schimba({ cheie, da }); setEroare('')
    try { const r = await actBifeaza(id, cheie, da); setEroare(r?.eroare ?? '') } catch { setEroare('Bifa nu s-a salvat. Verifică internetul și încearcă din nou.') }
  })
  return (
    <>
      {eroare && <p role="alert" className="mb-3"><Problema>{eroare}</Problema></p>}
      {fisa.flatMap((p) => p.linii.filter((l) => l.piese.length).map((l) => (
        <section key={l.id} className="mt-6 first:mt-0">
          <h3 className="text-[0.95rem] text-stins">{p.denumire}, {l.descriere}</h3>
          <ul className="mt-2 border-t">{l.piese.map((x) => {
            const da = alese.includes(x.cheie)
            return (
              <li key={x.cheie} className="border-b"><label className={`flex min-h-16 items-center gap-4 py-2.5 ${poate ? 'cursor-pointer' : ''} ${da ? 'text-stins' : ''}`}>
                <input type="checkbox" className="bifa size-6 before:size-3.5" checked={da} disabled={!poate} onChange={(e) => pune(x.cheie, e.target.checked)} />
                <span className="flex-1"><span className={`block ${da ? 'line-through' : ''}`}>{x.denumire || 'Piesă'}{x.bucati > 1 && `, ${x.bucati} bucăți`}</span>{muchiiText(x) && <span className="block text-[0.95rem] text-stins">{l.muchie || 'muchie'}: {muchiiText(x)}</span>}</span>
                <span className="cifre text-lg font-medium whitespace-nowrap">{masuri(x)}</span>
              </label></li>
            )
          })}</ul>
        </section>
      )))}
    </>
  )
}
