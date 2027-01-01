'use client'
import { useEffect, useRef, useState } from 'react'
import { formatBani, formatCant, type Moneda } from '@/lib/numere'
import type { ArticolOferta } from '@/servicii/oferte'

const simplu = (t: string) => t.toLocaleLowerCase('ro').normalize('NFD').replace(/\p{M}/gu, '')

export function AlegeArticol({ catalog, moneda, titlu, doar, onAlege, onInchide }: {
  catalog: ArticolOferta[]; moneda: Moneda; titlu: string; doar?: (a: ArticolOferta) => boolean; onAlege: (a: ArticolOferta) => void; onInchide: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [q, setQ] = useState('')
  useEffect(() => { ref.current?.showModal() }, [])
  const cuvinte = simplu(q).split(/\s+/).filter(Boolean)
  const gasite = catalog.filter((a) => (!doar || doar(a)) && cuvinte.every((c) => simplu(`${a.nume} ${a.categorie}`).includes(c)))
  const grupuri = [...Map.groupBy(gasite, (a) => a.categorie)]
  return (
    <dialog ref={ref} onClose={onInchide} onClick={(e) => { if (e.target === ref.current) ref.current.close() }} aria-label={titlu}
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-lg border-l bg-fond open:flex open:flex-col">
      <div className="border-b px-5 pt-5 pb-4">
        <div className="flex items-baseline justify-between gap-4"><h2>{titlu}</h2><button type="button" onClick={() => ref.current?.close()} className="legatura">Închide</button></div>
        <label className="mt-4 block"><span className="eticheta">Caută după nume, grosime sau finisaj</span>
          <input autoFocus type="search" className="camp" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && gasite[0]) { e.preventDefault(); onAlege(gasite[0]) } }} /></label>
      </div>
      <div className="flex-1 overflow-y-auto px-5 pb-10">
        {gasite.length === 0 && <p className="mt-6 text-stins">Nimic pentru „{q}”. Poți adăuga o linie liberă, scrisă de mână.</p>}
        {grupuri.map(([c, lista]) => (
          <section key={c} className="mt-6"><h3 className="text-stins">{c}</h3>
            <ul className="mt-2 border-t">{lista.map((a) => (
              <li key={a.variantaId} className="border-b"><button type="button" onClick={() => onAlege(a)} className="flex w-full items-center gap-4 py-2 text-left hover:bg-panou">
                {a.imagine && <span aria-hidden className="piatra h-11 w-16 shrink-0" style={{ backgroundImage: `url(${a.imagine})` }} />}
                <span className="flex-1 py-1.5">{a.nume}{a.liber !== null && <span className="block text-[0.95rem] text-stins">{a.liber ? `${formatCant(a.liber)} mp liberi în stoc` : 'nu e în stoc'}</span>}</span>
                <span className="cifre text-right whitespace-nowrap">{a.pretBani === null ? <span className="text-stins">fără preț</span> : <>{formatBani(a.pretBani, moneda)}<span className="text-stins">/{a.unitate.toLowerCase()}</span></>}</span>
              </button></li>
            ))}</ul>
          </section>
        ))}
      </div>
    </dialog>
  )
}
