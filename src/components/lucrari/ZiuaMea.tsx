import Link from 'next/link'
import { Semn } from '@/components/Stare'
import { adaugaZile, interval, ziLunga } from '@/lib/data'
import { formatCant } from '@/lib/numere'
import type { SarcinaMea } from '@/servicii/sarcini'

const titluZi = (zi: string, azi: string) => (zi === azi ? 'Azi' : zi === adaugaZile(azi, 1) ? 'Mâine' : ziLunga(zi))
/** Ce are omul de făcut, pe zile. Ce a rămas în urmă sau ține mai multe zile stă la azi. */
export function ZiuaMea({ sarcini, azi, gol }: { sarcini: SarcinaMea[]; azi: string; gol: string }) {
  const zile = [...Map.groupBy(sarcini, (s) => (s.dela < azi ? azi : s.dela))]
  if (zile[0]?.[0] !== azi) zile.unshift([azi, []])
  return (
    <div className="grid gap-10">{zile.map(([zi, ale]) => (
      <section key={zi}>
        <div className="flex items-baseline justify-between gap-6"><h2 className="first-letter:uppercase">{titluZi(zi, azi)}</h2>{ale.some((s) => s.aMea && (s.fel === 'montaj' || s.fel === 'masurare')) && <Link href={`/traseu?zi=${zi}`} className="legatura">Traseul</Link>}</div>
        {ale.length === 0 ? <p className="mt-3 text-stins">{gol}</p> : <ul className="mt-4 border-t">{ale.map((s) => (
          <li key={s.id} className="border-b"><Link href={`/sarcini/${s.id}`} className="grid grid-cols-[1fr_auto] gap-x-5 py-4 hover:bg-panou">
            <span className="text-lg leading-snug font-medium">{s.titlu}</span><span className="cifre whitespace-nowrap">{interval(s.ora, s.oraPana)}</span>
            <span className="text-stins">{[s.nume, s.fel === 'atelier' && s.mp > 0 && `${formatCant(s.mp)} mp`, s.utilaj].filter(Boolean).join(', ')}</span>
            <span className="text-right text-[0.95rem]">{s.lucreaza ? <Semn fel="rosu">lucrezi acum</Semn> : s.panaLa < azi ? <Semn fel="galben">întârziat</Semn> : !s.aMea ? <span className="text-stins">nimeni încă</span> : s.stare === 'inceputa' ? <span className="text-stins">început</span> : null}</span>
            {(s.fel === 'montaj' || s.fel === 'masurare') && s.adresa && <span className="col-span-2 mt-1 text-stins">{s.adresa}</span>}
          </Link></li>
        ))}</ul>}
      </section>
    ))}</div>
  )
}
