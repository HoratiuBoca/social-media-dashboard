import { mmInCm } from '@/lib/numere'
import type { FelPlaca } from '@/lib/stoc'

export const dimensiuni = (p: { lungimeMm: number; latimeMm: number }) => `${mmInCm(p.lungimeMm)} × ${mmInCm(p.latimeMm)}`
const mica = (url: string) => (url.startsWith('/imagini/') ? `${url}?mic` : url)

/** Placa văzută din față, la scara `--mm` a paginii. Un palet de dale arată trei plăci una în spatele alteia. */
export function Placa({ p, sters }: { p: { fel: FelPlaca; lungimeMm: number; latimeMm: number; imagine: string }; sters?: boolean }) {
  const marime = { width: `calc(${p.lungimeMm} * var(--mm))`, height: `calc(${p.latimeMm} * var(--mm))` }
  const fata = <span aria-hidden className={`piatra block max-w-full ${sters ? 'opacity-35' : ''}`} style={{ ...marime, backgroundImage: p.imagine ? `url(${mica(p.imagine)})` : undefined }} />
  if (p.fel !== 'dale') return fata
  return <span aria-hidden className="relative mt-2 mr-2 block w-fit">{[8, 4].map((d) => <span key={d} className="absolute border border-linie-tare bg-ridicat" style={{ ...marime, left: d, top: -d }} />)}<span className="relative block">{fata}</span></span>
}
