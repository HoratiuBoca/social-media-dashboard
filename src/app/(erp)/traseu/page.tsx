import type { Metadata } from 'next'
import Link from 'next/link'
import { sauNegasit } from '@/actions/baza'
import { Semn } from '@/components/Stare'
import { adaugaZile, azi, interval, ziLunga } from '@/lib/data'
import { poate } from '@/lib/drepturi'
import { cerePagina } from '@/lib/sesiune'
import { linkTraseu } from '@/lib/traseu'
import { oameni as listaOameni } from '@/servicii/program'
import { traseu } from '@/servicii/sarcini'

export const metadata: Metadata = { title: 'Traseu' }
const km = (m: number) => (m < 950 ? `${Math.round(m / 50) * 50} m` : `${Math.round(m / 1000)} km`)

export default async function Traseu({ searchParams }: { searchParams: Promise<{ zi?: string; om?: string }> }) {
  const u = await cerePagina('lucrari', 'vanzari')
  const s = await searchParams
  const zi = s.zi ?? azi()
  const alege = poate(u.rol, 'planificare')
  const omId = alege && s.om ? s.om : u.id
  const [t, toti] = await Promise.all([sauNegasit(traseu(u, zi, omId)), alege ? listaOameni() : []])
  const spre = (z: string) => `/traseu?${new URLSearchParams({ zi: z, ...(omId !== u.id ? { om: omId } : {}) })}`
  const montatori = toti.filter((o) => o.rol === 'montator' || o.id === omId)
  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-5"><div><p className="text-stins">{omId === u.id ? 'Traseul tău' : `Traseul pentru ${t.om}`}</p><h1 className="mt-1 first-letter:uppercase">{zi === azi() ? 'Azi' : ziLunga(zi)}</h1></div>
        <nav aria-label="Ziua" className="flex gap-3"><Link className="buton" href={spre(adaugaZile(zi, -1))} aria-label="Ziua dinainte"><span aria-hidden>←</span></Link><Link className="buton" href={spre(adaugaZile(zi, 1))} aria-label="Ziua următoare"><span aria-hidden>→</span></Link></nav></div>
      {montatori.length > 0 && <nav aria-label="Om" className="mt-6 flex flex-wrap gap-x-6 gap-y-2">{montatori.map((o) => <Link key={o.id} href={`/traseu?zi=${zi}&om=${o.id}`} aria-current={o.id === omId} className="border-b-2 border-transparent pb-1 text-stins hover:text-text aria-[current=true]:border-rosu aria-[current=true]:text-text">{o.nume}</Link>)}</nav>}
      {t.opriri.length === 0 ? <p className="mt-10 text-stins">Nicio vizită la clienți în ziua asta.</p> : <>
        {t.harta && <a className="buton buton-rosu mt-8 min-h-14 w-full text-lg" href={t.harta} target="_blank" rel="noreferrer">Deschide traseul în hartă</a>}
        <ol className="mt-8 border-t border-linie-tare">
          {t.plecare && <li className="border-b py-3 text-stins">Plecare din {t.plecare.nume}</li>}
          {t.opriri.map((o, i) => {
            const harta = linkTraseu(null, [o])
            return (
              <li key={o.id} className="grid grid-cols-[2.25rem_1fr] gap-x-3 border-b py-5">
                <span className="text-[1.75rem] leading-none font-medium">{i + 1}</span>
                <div>
                  <p className="flex items-baseline justify-between gap-4"><Link href={`/sarcini/${o.id}`} className="text-lg leading-snug font-medium hover:underline">{o.titlu}</Link><span className="cifre whitespace-nowrap">{interval(o.ora, o.oraPana)}</span></p>
                  <p className="text-stins">{o.stare === 'gata' ? <Semn fel="verde">{o.nume}, gata</Semn> : o.nume}, {o.client}</p>
                  <p className="mt-2">{o.adresa || 'Fără adresă'}{o.metri !== null && <span className="text-stins">, cam {km(o.metri)} în linie dreaptă</span>}</p>
                  {!o.loc && <p className="text-[0.95rem] text-stins">Locul nu este salvat, deci oprirea nu intră la socoteala drumului. Salvează-l când ajungi.</p>}
                  <p className="mt-4 flex flex-wrap gap-3"><Link className="buton buton-mic" href={`/sarcini/${o.id}`}>Deschide</Link>{harta && <a className="buton buton-mic" href={harta} target="_blank" rel="noreferrer">Harta</a>}{o.telefon && <a className="buton buton-mic" href={`tel:${o.telefon.replace(/\s/g, '')}`}>Sună{o.contact ? ` ${o.contact}` : ''}</a>}</p>
                </div>
              </li>
            )
          })}
        </ol></>}
    </div>
  )
}
