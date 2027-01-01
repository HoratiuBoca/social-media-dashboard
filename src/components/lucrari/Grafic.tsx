import Link from 'next/link'
import { zileIntre, adaugaZile, perioada, ziScurta } from '@/lib/data'
import type { Sarcina } from '@/servicii/lucrari'

const BARA = { gata: 'bg-text/55', inceputa: 'bg-rosu', programata: 'border border-linie-tare bg-ridicat' } as const
/** Pașii pe o axă de zile, cu ziua de azi trasă peste ei. */
export function Grafic({ pasi, azi }: { pasi: Sarcina[]; azi: string }) {
  const dela = pasi.reduce((a, p) => (p.dela < a ? p.dela : a), pasi[0]!.dela), panaLa = pasi.reduce((a, p) => (p.panaLa > a ? p.panaLa : a), pasi[0]!.panaLa)
  const zile = zileIntre(dela, panaLa) + 1
  const la = (zi: string) => (zileIntre(dela, zi) / zile) * 100
  const marcaje = zile <= 10 ? Array.from({ length: zile }, (_, i) => i) : [0, Math.floor(zile / 4), Math.floor(zile / 2), Math.floor((3 * zile) / 4)]
  return (
    <div className="mt-5">
      <div className="hidden grid-cols-[minmax(9rem,14rem)_1fr] gap-x-6 md:grid">
        <span /><div className="relative h-6 border-b border-linie-tare text-sm text-stins">{marcaje.map((i) => <span key={i} className="absolute whitespace-nowrap" style={{ left: `${(i / zile) * 100}%` }}>{ziScurta(adaugaZile(dela, i))}</span>)}</div>
      </div>
      <ol>{pasi.map((p) => (
        <li key={p.id} className="border-b">
          <Link href={`/sarcini/${p.id}`} className="grid gap-x-6 gap-y-1.5 py-3.5 hover:bg-panou md:grid-cols-[minmax(9rem,14rem)_1fr] md:items-center">
            <span className="flex items-baseline justify-between gap-3 md:block"><span className="font-medium">{p.nume}</span><span className="block text-[0.95rem] text-stins">{p.oameni.map((o) => o.nume).join(', ') || p.utilaj || 'fără nimeni'}</span></span>
            <span className="relative block h-7 max-md:hidden">
              {azi >= dela && azi <= panaLa && <span aria-hidden className="absolute -inset-y-3.5 w-px bg-rosu" style={{ left: `${la(azi)}%` }} />}
              <span className={`absolute inset-y-0 flex items-center ${BARA[p.stare]}`} style={{ left: `${la(p.dela)}%`, width: `max(${((zileIntre(p.dela, p.panaLa) + 1) / zile) * 100}%, 6px)` }} />
            </span>
            <span className="flex items-center gap-3 text-[0.95rem] text-stins md:hidden"><span aria-hidden className={`semn ${p.stare === 'gata' ? 'bg-current' : p.stare === 'inceputa' ? 'border-rosu bg-rosu' : ''}`} />{perioada(p.dela, p.panaLa)}</span>
          </Link>
        </li>
      ))}</ol>
    </div>
  )
}
