import type { Metadata } from 'next'
import Link from 'next/link'
import { actDeblocheaza } from '@/actions/lucrari'
import { Actiune } from '@/components/Actiune'
import { Blocheaza } from '@/components/program/Blocheaza'
import { Saptamana, type Vedere } from '@/components/program/Saptamana'
import { adaugaZile, azi, ziLunga } from '@/lib/data'
import { luniDin } from '@/lib/program'
import { cerePagina } from '@/lib/sesiune'
import { saptamana } from '@/servicii/program'
import { listaDepozite } from '@/servicii/stoc'

export const metadata: Metadata = { title: 'Program' }
const VEDERI: [Vedere, string][] = [['oameni', 'Oameni'], ['utilaje', 'Utilaje'], ['fel', 'Tip de lucru']]

export default async function Program({ searchParams }: { searchParams: Promise<{ vedere?: string; zi?: string; depozit?: string }> }) {
  const u = await cerePagina('lucrari', 'vanzari')
  const s = await searchParams
  const vedere = VEDERI.find(([v]) => v === s.vedere)?.[0] ?? 'oameni'
  const [d, depozite] = await Promise.all([saptamana(u, s.zi ?? '', s.depozit), listaDepozite()])
  const zi = azi(), acum = luniDin(zi)
  const spre = (x: { vedere?: string; zi?: string; depozit?: string }) => {
    const p = { vedere: vedere === 'oameni' ? '' : vedere, zi: d.luni === acum ? '' : d.luni, depozit: s.depozit ?? '', ...x }
    const q = new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][]).toString()
    return `/program${q ? `?${q}` : ''}`
  }
  const vineri = adaugaZile(d.luni, 4), [, prima] = ziLunga(d.luni).split(', '), [, ultima] = ziLunga(vineri).split(', ')
  const legatura = 'border-b-2 border-transparent pb-1 text-stins hover:text-text aria-[current=true]:border-rosu aria-[current=true]:text-text'
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div><h1>Program</h1><p className="mt-2 text-lg text-stins">{d.luni === acum ? 'Săptămâna asta' : d.luni === adaugaZile(acum, 7) ? 'Săptămâna viitoare' : 'Săptămâna'}, {prima!.split(' ')[1] === ultima!.split(' ')[1] ? prima!.split(' ')[0] : prima} – {ultima} {vineri.slice(0, 4)}</p></div>
        <nav aria-label="Săptămâna" className="flex gap-3"><Link className="buton" href={spre({ zi: adaugaZile(d.luni, -7) })} aria-label="Săptămâna dinainte"><span aria-hidden>←</span></Link><Link className="buton" href={spre({ zi: '' })}>Azi</Link><Link className="buton" href={spre({ zi: adaugaZile(d.luni, 7) })} aria-label="Săptămâna următoare"><span aria-hidden>→</span></Link></nav>
      </div>
      <div className="mt-9 flex flex-wrap items-baseline justify-between gap-x-10 gap-y-4">
        <nav aria-label="Vedere" className="flex gap-6 max-md:hidden">{VEDERI.map(([v, n]) => <Link key={v} href={spre({ vedere: v === 'oameni' ? '' : v })} aria-current={vedere === v} className={legatura}>{n}</Link>)}</nav>
        {depozite.length > 1 && <nav aria-label="Atelier" className="flex flex-wrap gap-6">{[{ id: '', nume: 'Toate' }, ...depozite].map((x) => <Link key={x.id} href={spre({ depozit: x.id })} aria-current={(s.depozit ?? '') === x.id} className={legatura}>{x.nume}</Link>)}</nav>}
      </div>
      <div className="mt-4"><Saptamana d={d} vedere={vedere} azi={zi} /></div>
      {d.sarcini.some((x) => x.conduce && x.stare !== 'gata') && <p className="mt-4 text-[0.95rem] text-stins max-md:hidden">Trage un pas în altă zi{vedere === 'oameni' ? ' sau la alt om' : vedere === 'utilaje' ? ' sau pe alt utilaj' : ''}. Apasă pe el pentru ore, durată și echipă.</p>}

      <div className="mt-16 grid gap-x-16 gap-y-14 lg:grid-cols-[3fr_2fr]">
        {d.faraProgram.length > 0 && <section><h2>De programat</h2>
          <ul className="mt-4 border-t">{d.faraProgram.map((l) => <li key={l.id} className="border-b"><Link href={`/lucrari/${l.id}`} className="flex items-baseline justify-between gap-6 py-3.5 hover:bg-panou"><span><span className="text-lg font-medium">{l.titlu}</span><span className="block text-stins">{l.client}</span></span><span className="cifre text-stins">{l.numar}</span></Link></li>)}</ul></section>}
        {d.poateBloca && <section><h2>Zile blocate</h2>
          {d.blocate.length === 0 ? <p className="mt-3 text-stins">Nicio zi blocată. Sărbătorile legale sunt deja libere.</p> : <ul className="mt-4 border-t">{d.blocate.map((b) => <li key={b.zi} className="flex items-center justify-between gap-6 border-b py-2.5"><span className="first-letter:uppercase">{ziLunga(b.zi)}{b.motiv && <span className="text-stins">, {b.motiv}</span>}</span><Actiune mic actiune={actDeblocheaza.bind(null, b.zi)}>Deblochează</Actiune></li>)}</ul>}
          <Blocheaza azi={zi} /></section>}
      </div>
    </>
  )
}
