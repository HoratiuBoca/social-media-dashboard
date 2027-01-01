import type { ReactNode } from 'react'
import type { StareComanda, StareOferta, StarePlaca } from '@/db/schema'

const SEMNE = {
  gol: '', plin: 'bg-current', verde: 'border-verde bg-verde', rosu: 'border-rosu bg-rosu', galben: 'border-galben bg-galben',
  jumatate: 'border-galben bg-[linear-gradient(135deg,var(--galben)_50%,transparent_50%)]', taiat: 'bg-[linear-gradient(135deg,transparent_42%,currentColor_42%_58%,transparent_58%)] text-stins',
}
export type FelSemn = keyof typeof SEMNE
/** Pătrat gol, plin sau tăiat pe diagonală. Starea se citește și din text, nu doar din culoare. */
export const Semn = ({ fel, children }: { fel: FelSemn; children: ReactNode }) => (
  <span className="inline-flex items-baseline gap-2 whitespace-nowrap"><span aria-hidden className={`semn ${SEMNE[fel]}`} />{children}</span>
)

export const NUME_STARE: Record<StareOferta, string> = { ciorna: 'Ciornă', aprobare: 'De aprobat', trimisa: 'Trimisă', acceptata: 'Acceptată', refuzata: 'Refuzată' }
export function Stare({ stare, alerta, text }: { stare: StareOferta; alerta?: 'galben' | 'rosu' | null; text?: string }) {
  const semn = { ciorna: 'gol', aprobare: 'jumatate', trimisa: alerta ?? 'plin', acceptata: 'verde', refuzata: 'taiat' } as const
  return <Semn fel={semn[stare]}>{text ?? NUME_STARE[stare]}</Semn>
}

const PLACA: Record<StarePlaca, [FelSemn, string]> = { stoc: ['verde', 'În stoc'], consumata: ['plin', 'Consumată'], rebut: ['taiat', 'Rebut'], returnata: ['taiat', 'Returnată la furnizor'], lipsa: ['rosu', 'Lipsă la inventar'] }
export const StareaPlacii = ({ stare }: { stare: StarePlaca }) => <Semn fel={PLACA[stare][0]}>{PLACA[stare][1]}</Semn>
const COMANDA: Record<StareComanda, [FelSemn, string]> = { ciorna: ['gol', 'Ciornă'], trimisa: ['plin', 'Trimisă'], partiala: ['jumatate', 'Sosită în parte'], receptionata: ['verde', 'Recepționată'], anulata: ['taiat', 'Anulată'] }
export const StareaComenzii = ({ stare }: { stare: StareComanda }) => <Semn fel={COMANDA[stare][0]}>{COMANDA[stare][1]}</Semn>
