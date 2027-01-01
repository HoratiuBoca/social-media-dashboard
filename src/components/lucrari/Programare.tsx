'use client'
import { startTransition, useActionState, useEffect, useRef, useState } from 'react'
import { actMutaMontajul, actPrevizualizare, actProgrameaza, type Previzualizare } from '@/actions/lucrari'
import { Alege, Bifa, Camp } from '@/components/campuri'
import { Formular, Problema } from '@/components/Formular'
import { formatZi, perioada, ziLunga } from '@/lib/data'
import { Oameni, type Om } from './FormSarcina'

/** Alegi ziua montajului, iar pașii își iau singuri datele înapoi de la ea. */
export function Programare({ lucrareId, fluxuri, oameni, azi }: { lucrareId: string; fluxuri: { id: string; nume: string; implicit: boolean }[]; oameni: Om[]; azi: string }) {
  const [fluxId, setFlux] = useState(fluxuri.find((f) => f.implicit)?.id ?? fluxuri[0]?.id ?? '')
  const [montaj, setMontaj] = useState<string | null>(null)
  const [d, setD] = useState<{ eroare?: string; date?: Previzualizare }>({})
  const [r, trimite, lucreaza] = useActionState(actProgrameaza.bind(null, lucrareId), null)
  const nr = useRef(0)
  useEffect(() => {
    const al = ++nr.current
    void actPrevizualizare(lucrareId, fluxId, montaj).then((x) => { if (al === nr.current) setD(x) })
  }, [lucrareId, fluxId, montaj])
  const p = d.date
  return (
    <form className="bg-panou p-[clamp(1.25rem,3vw,2rem)]" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => trimite(f)) }}>
      <h2>Programează lucrarea</h2>
      <div className="mt-6 grid gap-x-10 gap-y-8 md:grid-cols-2">
        <div className="grid content-start gap-5">
          <Alege eticheta="Flux" name="fluxId" value={fluxId} onChange={(e) => setFlux(e.target.value)}>{fluxuri.map((f) => <option key={f.id} value={f.id}>{f.nume}</option>)}</Alege>
          <Camp eticheta="Ziua montajului" name="montaj" type="date" min={azi} required value={p?.montaj ?? montaj ?? ''} onChange={(e) => { if (e.target.value) setMontaj(e.target.value) }} ajutor={p && `Prima zi posibilă: ${ziLunga(p.prima)}`} />
          <div className="grid grid-cols-2 gap-x-6"><Camp eticheta="De la ora" name="ora" type="time" /><Camp eticheta="Până la ora" name="oraPana" type="time" /></div>
          <Oameni oameni={oameni} alesi={[]} />
        </div>
        <div aria-live="polite">
          {p && <ol className="border-t">{p.pasi.map((x, i) => <li key={i} className="flex items-baseline justify-between gap-4 border-b py-3"><span>{x.nume}</span><span className="cifre whitespace-nowrap text-stins">{perioada(x.dela, x.panaLa)}</span></li>)}</ol>}
          {p && !p.incape && <div className="mt-5 border-l-2 border-galben pl-4"><p>Nu este timp pentru toți pașii. Prima zi la care încap este {formatZi(p.prima)}.</p><Bifa eticheta="Înghesuie-i, începând de azi" name="inghesuit" className="mt-3" /></div>}
          {d.eroare && <Problema>{d.eroare}</Problema>}
        </div>
      </div>
      <div className="mt-8 flex flex-wrap items-center gap-4"><button className="buton buton-rosu" disabled={lucreaza || !p}>{lucreaza ? 'Se programează…' : 'Programează'}</button><p role="status">{r?.eroare && <Problema>{r.eroare}</Problema>}</p></div>
    </form>
  )
}

export const MutaMontajul = ({ lucrareId, montaj, azi }: { lucrareId: string; montaj: string; azi: string }) => (
  <Formular actiune={actMutaMontajul.bind(null, lucrareId)} buton="Mută" confirmare="Mutat" secundar className="mt-4">
    <Camp eticheta="Ziua nouă" name="montaj" type="date" min={azi} defaultValue={montaj} required ajutor="Pașii neîncepuți se mută odată cu montajul." />
    <Bifa eticheta="Înghesuie pașii dacă nu este timp" name="inghesuit" className="mt-4" />
  </Formular>
)
