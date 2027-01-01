'use client'
import { useState, type ComponentProps } from 'react'
import { parseSutimi, scrieSutimi } from '@/lib/numere'

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  valoare: number
  onValoare: (n: number) => void
  citeste?: (t: string) => number | null
  scrie?: (n: number) => string
  max?: number
}
/** Câmp numeric scris românește. Cât timp textul nu e un număr, valoarea veche rămâne și câmpul se marchează. */
export function CampNumar({ valoare, onValoare, citeste = parseSutimi, scrie = scrieSutimi, max = 1_000_000_000, className = '', ...r }: Props) {
  const [text, setText] = useState<string | null>(null)
  const bun = (t: string) => { const n = t.trim() ? citeste(t) : 0; return n !== null && n <= max ? n : null }
  return (
    <input
      {...r} inputMode="decimal" autoComplete="off" className={`camp cifre text-right ${className}`}
      value={text ?? (valoare === 0 ? '' : scrie(valoare))} placeholder="0" aria-invalid={text !== null && bun(text) === null}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => { const t = e.target.value; setText(t); const n = bun(t); if (n !== null && n !== valoare) onValoare(n) }}
      onBlur={() => { if (text !== null && bun(text) !== null) setText(null) }}
    />
  )
}
