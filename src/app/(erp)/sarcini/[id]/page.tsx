import type { Metadata } from 'next'
import Link from 'next/link'
import { sauNegasit } from '@/actions/baza'
import { Cronometru } from '@/components/lucrari/Cronometru'
import { FisaDeLucru } from '@/components/lucrari/FisaDeLucru'
import { Locul } from '@/components/lucrari/Locul'
import { Piese } from '@/components/lucrari/Piese'
import { Poze } from '@/components/lucrari/Poze'
import { Predare } from '@/components/lucrari/Predare'
import { Semn } from '@/components/Stare'
import { durata, formatMoment, interval, perioada } from '@/lib/data'
import { poate } from '@/lib/drepturi'
import { formatCant } from '@/lib/numere'
import { cereUtilizator } from '@/lib/sesiune'
import { linkTraseu } from '@/lib/traseu'
import { fisaSarcinii, orePeOm } from '@/servicii/sarcini'

export const metadata: Metadata = { title: 'Pas' }

export default async function Sarcina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const u = await cereUtilizator(`/sarcini/${id}`)
  const f = await sauNegasit(fisaSarcinii(u, id))
  const { sarcina: s, lucrare: l } = f
  const gata = s.stare === 'gata', laClient = s.fel === 'montaj' || s.fel === 'masurare'
  const eu = s.pontaje.filter((p) => p.cineId === u.id), ore = orePeOm(s.pontaje), aleMele = orePeOm(eu)[0]
  const harta = linkTraseu(null, [{ loc: l.loc, adresa: l.adresa }])
  const cuPiese = f.chei.length > 0 && s.fel !== 'masurare', lipsa = f.chei.filter((c) => !s.bifate.includes(c)).length
  return (
    <div className="mx-auto grid max-w-[68rem] gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="min-w-0">
        <p className="text-stins"><Link href={`/lucrari/${l.id}`} className="legatura cifre">{l.numar}</Link>, {f.client}</p>
        <h1 className="mt-2">{s.nume}</h1>
        <p className="mt-2 text-lg">{l.titlu}</p>
        <p className="mt-1 text-stins">{[perioada(s.dela, s.panaLa), interval(s.ora, s.oraPana), s.utilaj, s.fel === 'atelier' && s.mp > 0 && `${formatCant(s.mp)} mp`].filter(Boolean).join(', ')}</p>
      </div>

      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        {f.poate && !gata ? <Cronometru id={id} secunde={aleMele?.secunde ?? 0} porneste={!!aleMele?.deschis} predare={f.predare} lipsa={cuPiese && s.fel === 'atelier' && s.bifate.length > 0 ? lipsa : 0} />
          : gata ? <div><p className="text-xl font-medium"><Semn fel="verde">Gata</Semn></p>{s.terminataLa && <p className="mt-1 text-stins">{formatMoment(s.terminataLa)}</p>}{s.procesVerbal && <a className="buton mt-5 w-full" href={`/lucrari/${l.id}/pv`} target="_blank">Procesul-verbal</a>}</div>
            : <p className="text-stins">{l.stare !== 'deschisa' ? 'Lucrarea este închisă.' : 'Pasul este al altui coleg.'}</p>}
        {ore.length > 0 && <dl className="cifre mt-6 grid grid-cols-[1fr_auto] gap-y-1.5 border-t pt-4">{ore.map((o) => <div key={o.cine} className="contents"><dt>{o.cine}{o.deschis && <span className="text-stins">, lucrează acum</span>}</dt><dd className="text-right">{durata(o.secunde)}</dd></div>)}</dl>}
        {ore.length === 0 && s.oameni.length > 0 && <p className="mt-6 border-t pt-4 text-stins">{s.oameni.map((o) => o.nume).join(', ')}</p>}
        {laClient && <div className="mt-6 border-t pt-5">
          <p>{l.adresa || 'Fără adresă'}</p>{(l.contact || l.telefon) && <p className="text-stins">{[l.contact, l.telefon].filter(Boolean).join(', ')}</p>}
          <div className="mt-4 grid grid-cols-2 gap-3">{harta && <a className="buton" href={harta} target="_blank" rel="noreferrer">Harta</a>}{l.telefon && <a className="buton" href={`tel:${l.telefon.replace(/\s/g, '')}`}>Sună</a>}
            {l.stare === 'deschisa' && <div className="contents [&>button]:col-span-2"><Locul lucrareId={l.id} are={!!l.loc} /></div>}</div>
          {s.confirmare === 'confirmata' && <p className="mt-4"><Semn fel="verde">Clientul a confirmat vizita</Semn></p>}{s.confirmare === 'alta_zi' && <p className="mt-4 border-l-2 border-galben pl-3">Clientul cere altă zi: {s.confirmareMesaj}</p>}
        </div>}
        <p className="mt-6 border-t pt-4 text-[0.95rem] text-stins">Pentru întrebări, {f.responsabil.nume}{f.responsabil.telefon && <>, <a className="legatura" href={`tel:${f.responsabil.telefon.replace(/\s/g, '')}`}>{f.responsabil.telefon}</a></>}</p>
      </div>

      <div className="grid min-w-0 content-start gap-12">
        {(s.note || l.note) && <div className="border-l-2 border-linie-tare pl-4 whitespace-pre-line">{[s.note, l.note].filter(Boolean).join('\n')}</div>}
        {cuPiese && <section><div className="mb-4 flex items-baseline justify-between gap-4"><h2>Piese</h2><span className="cifre text-stins">{f.chei.length - lipsa} din {f.chei.length}</span></div><Piese id={id} fisa={f.fisa} bifate={s.bifate} poate={f.poate && !gata} /></section>}
        {s.fel === 'atelier' && poate(u.rol, 'taiere') && !gata && <p><Link href="/stoc/scaneaza" className="buton">Scanează placa pe care o tai</Link></p>}
        <section><h2 className="mb-4">Poze</h2><Poze lucrareId={l.id} sarcinaId={id} poze={f.poze.map(({ cineId, sarcinaId: _, ...p }) => ({ ...p, aMea: f.conduce || cineId === u.id }))} /></section>
        {f.predare && f.poate && !gata && <Predare id={id} contact={l.contact} neterminate={f.neterminate} />}
        <section>{cuPiese ? <details className="border-y"><summary className="py-4"><span className="legatura">Toată comanda, fără prețuri</span></summary><div className="pb-6"><FisaDeLucru fisa={f.fisa} /></div></details> : <><h2>Comanda</h2><FisaDeLucru fisa={f.fisa} /></>}</section>
      </div>
    </div>
  )
}
