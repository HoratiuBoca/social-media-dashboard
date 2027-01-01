'use client'
import { mmInCm } from '@/lib/numere'
import { LATURI, type Latura, type Piesa } from '@/lib/oferta/tipuri'

const NUME: Record<Latura, string> = { fata: 'față', spate: 'spate', stanga: 'stânga', dreapta: 'dreapta' }
const ZONA: Record<Latura, string> = {
  fata: 'inset-x-2 -bottom-2.5 h-5 [&>span]:inset-x-[-0.5rem] [&>span]:top-1/2', spate: 'inset-x-2 -top-2.5 h-5 [&>span]:inset-x-[-0.5rem] [&>span]:top-1/2',
  stanga: 'inset-y-2 -left-2.5 w-5 [&>span]:inset-y-[-0.5rem] [&>span]:left-1/2', dreapta: 'inset-y-2 -right-2.5 w-5 [&>span]:inset-y-[-0.5rem] [&>span]:left-1/2',
}
/** Piesa la scară, văzută de sus. Latura din față e jos. Apăsarea pe o latură o marchează finisată. */
export function SchitaPiesa({ piesa: p, onLatura, imagine }: { piesa: Piesa; onLatura?: (l: Latura) => void; imagine?: string }) {
  const [W, H] = [104, 60]
  const scara = Math.min(W / (p.lungimeMm || 1000), H / (p.latimeMm || 500))
  const w = Math.max(16, (p.lungimeMm || 1000) * scara), h = Math.max(16, (p.latimeMm || 500) * scara)
  return (
    <div className="grid h-[5rem] w-[7.75rem] shrink-0 place-items-center">
      <div className="relative bg-ridicat bg-cover bg-center" style={{ width: w, height: h, backgroundImage: imagine ? `url(${imagine})` : undefined }}>
        {LATURI.map((l) => {
          const activ = p.muchii[l]
          const linie = <span aria-hidden className={`absolute ${l === 'fata' || l === 'spate' ? (activ ? 'h-1 -translate-y-1/2' : 'h-px -translate-y-1/2') : activ ? 'w-1 -translate-x-1/2' : 'w-px -translate-x-1/2'} ${activ ? 'bg-rosu' : 'bg-linie-tare group-hover:bg-text'}`} />
          return onLatura
            ? <button key={l} type="button" aria-pressed={activ} onClick={() => onLatura(l)} title={`Muchie ${NUME[l]}, ${mmInCm(l === 'fata' || l === 'spate' ? p.lungimeMm : p.latimeMm)} cm`} aria-label={`Muchie ${NUME[l]} finisată`} className={`group absolute ${ZONA[l]}`}>{linie}</button>
            : <span key={l} className={`absolute ${ZONA[l]}`}>{linie}</span>
        })}
      </div>
    </div>
  )
}
