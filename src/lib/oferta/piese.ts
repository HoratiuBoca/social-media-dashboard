import { mmInCm } from '@/lib/numere'
import type { Linie } from './tipuri'

/** Piesele pe scurt: „Blat 240 × 62 cm, 2 buc.” */
export const pieseText = (l: Linie) => l.fel !== 'piese' ? [] : l.piese.filter((p) => p.lungimeMm || p.denumire).map((p) =>
  [p.denumire, p.lungimeMm ? `${mmInCm(p.lungimeMm)}${p.latimeMm ? ` × ${mmInCm(p.latimeMm)}` : ''} cm` : '', p.bucati !== 1 ? `${p.bucati} buc.` : ''].filter(Boolean).join(', '))
