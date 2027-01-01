import type { StareOferta } from '@/db/schema'

export const NUME_STARE: Record<StareOferta, string> = { ciorna: 'Ciornă', aprobare: 'De aprobat', trimisa: 'Trimisă', acceptata: 'Acceptată', refuzata: 'Refuzată' }

/** Pătrat gol, plin sau tăiat pe diagonală. Starea se citește și din text, nu doar din culoare. */
export function Stare({ stare, alerta, text }: { stare: StareOferta; alerta?: 'galben' | 'rosu' | null; text?: string }) {
  const semn = {
    ciorna: '', aprobare: 'border-galben bg-[linear-gradient(135deg,var(--galben)_50%,transparent_50%)]',
    trimisa: alerta === 'rosu' ? 'border-rosu bg-rosu' : alerta === 'galben' ? 'border-galben bg-galben' : 'bg-current',
    acceptata: 'border-verde bg-verde', refuzata: 'bg-[linear-gradient(135deg,transparent_42%,currentColor_42%_58%,transparent_58%)] text-stins',
  }[stare]
  return <span className="inline-flex items-baseline gap-2 whitespace-nowrap"><span aria-hidden className={`semn ${semn}`} />{text ?? NUME_STARE[stare]}</span>
}
