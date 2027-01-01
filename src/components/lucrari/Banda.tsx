import type { PasLucrare } from '@/servicii/lucrari'

const STARE = { gata: 'gata', inceputa: 'în lucru', programata: 'programat' } as const
/** Câte o bucată pentru fiecare pas: plină când e gata, roșie la ce se lucrează acum. */
export function Banda({ pasi, className = '' }: { pasi: PasLucrare[]; className?: string }) {
  return (
    <ol className={`flex gap-1 ${className}`}>
      {pasi.map((p) => <li key={p.id} title={`${p.nume}, ${STARE[p.stare]}`} className={`h-1.5 flex-1 ${p.stare === 'gata' ? 'bg-text' : p.stare === 'inceputa' ? 'bg-rosu' : 'border border-linie-tare'}`}><span className="sr-only">{p.nume}, {STARE[p.stare]}</span></li>)}
    </ol>
  )
}
