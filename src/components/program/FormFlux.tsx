'use client'
import { useState, useTransition } from 'react'
import { actFlux } from '@/actions/program'
import { Bifa, Camp } from '@/components/campuri'
import { Problema } from '@/components/Formular'
import { FELURI_SARCINA, NUME_FEL_SARCINA, type FelSarcina, type PasFlux } from '@/lib/program'

type Rand = { cheie: number; nume: string; fel: FelSarcina; zile: string; pauza: string; utilajId: string; omId: string }
type Om = { id: string; nume: string }
type Flux = { id: string; nume: string; implicit: boolean; activ: boolean; pasi: PasFlux[] }
let urmator = 0
const rand = (p?: PasFlux): Rand => ({ cheie: ++urmator, nume: p?.nume ?? '', fel: p?.fel ?? 'atelier', zile: String(p?.zile ?? 1), pauza: String(p?.pauza ?? 0), utilajId: p?.utilajId ?? '', omId: p?.omId ?? '' })
const intreg = (t: string) => (/^\d+$/.test(t.trim()) ? Number(t) : -1)

/** Pașii unui flux. La programare, fiecare pas își ia singur zilele, numărate înapoi de la montaj. */
export function FormFlux({ flux, utilaje, oameni }: { flux?: Flux; utilaje: Om[]; oameni: Om[] }) {
  const [nume, setNume] = useState(flux?.nume ?? '')
  const [implicit, setImplicit] = useState(flux?.implicit ?? false)
  const [activ, setActiv] = useState(flux?.activ ?? true)
  const [pasi, setPasi] = useState<Rand[]>(() => flux?.pasi.map(rand) ?? [rand(), rand({ nume: 'Montaj', fel: 'montaj', zile: 1, pauza: 0, utilajId: null, omId: null })])
  const [r, setR] = useState<{ eroare?: string; gata?: boolean }>({})
  const [lucreaza, porneste] = useTransition()
  const pune = (cheie: number, x: Partial<Rand>) => { setR({}); setPasi((l) => l.map((p) => (p.cheie === cheie ? { ...p, ...x } : p))) }
  const muta = (i: number, cu: number) => setPasi((l) => { const n = [...l]; const [p] = n.splice(i, 1); n.splice(i + cu, 0, p!); return n })
  const salveaza = () => porneste(async () => {
    try {
      const x = await actFlux(flux?.id ?? null, { nume, implicit, activ, pasi: pasi.map((p) => ({ nume: p.nume, fel: p.fel, zile: intreg(p.zile), pauza: intreg(p.pauza), utilajId: p.utilajId || null, omId: p.omId || null })) })
      setR({ eroare: x?.eroare, gata: !!x?.gata })
      if (x?.gata && !flux) { setNume(''); setImplicit(false); setPasi([rand(), rand({ nume: 'Montaj', fel: 'montaj', zile: 1, pauza: 0, utilajId: null, omId: null })]) }
    } catch { setR({ eroare: 'Nu s-a salvat. Verifică internetul și încearcă din nou.' }) }
  })
  return (
    <form onSubmit={(e) => { e.preventDefault(); salveaza() }}>
      <Camp eticheta="Nume" value={nume} onChange={(e) => setNume(e.target.value)} required />
      <ol className="mt-6 border-t">
        {pasi.map((p, i) => (
          <li key={p.cheie} className="grid grid-cols-2 gap-x-5 gap-y-3 border-b py-4 sm:grid-cols-6">
            <Camp eticheta={`Pasul ${i + 1}`} value={p.nume} onChange={(e) => pune(p.cheie, { nume: e.target.value })} required className="col-span-2 sm:col-span-4" />
            <label className="col-span-2"><span className="eticheta">Fel</span><select className="camp" value={p.fel} onChange={(e) => pune(p.cheie, { fel: e.target.value as FelSarcina })}>{FELURI_SARCINA.map((f) => <option key={f} value={f}>{NUME_FEL_SARCINA[f]}</option>)}</select></label>
            <Camp eticheta="Zile" inputMode="numeric" value={p.zile} onChange={(e) => pune(p.cheie, { zile: e.target.value })} required /><Camp eticheta="Pauză după" inputMode="numeric" value={p.pauza} onChange={(e) => pune(p.cheie, { pauza: e.target.value })} required />
            <label className="sm:col-span-2"><span className="eticheta">Utilaj</span><select className="camp" value={p.utilajId} onChange={(e) => pune(p.cheie, { utilajId: e.target.value })}><option value="">Fără</option>{utilaje.map((m) => <option key={m.id} value={m.id}>{m.nume}</option>)}</select></label>
            <label className="sm:col-span-2"><span className="eticheta">De obicei</span><select className="camp" value={p.omId} onChange={(e) => pune(p.cheie, { omId: e.target.value })}><option value="">Oricine</option>{oameni.map((m) => <option key={m.id} value={m.id}>{m.nume}</option>)}</select></label>
            <div className="col-span-2 flex gap-5 text-[0.95rem] text-stins sm:col-span-6">
              <button type="button" disabled={i === 0} className="hover:text-text disabled:invisible" onClick={() => muta(i, -1)}>Mai sus</button><button type="button" disabled={i === pasi.length - 1} className="hover:text-text disabled:invisible" onClick={() => muta(i, 1)}>Mai jos</button>
              {pasi.length > 1 && <button type="button" className="ml-auto hover:text-text" onClick={() => setPasi((l) => l.filter((x) => x.cheie !== p.cheie))}>Scoate pasul</button>}
            </div>
          </li>
        ))}
      </ol>
      <button type="button" className="buton buton-mic mt-4" onClick={() => setPasi((l) => [...l, rand()])}>Adaugă un pas</button>
      <div className="mt-6 flex flex-wrap gap-x-8 gap-y-3"><Bifa eticheta="Propus la lucrările noi" checked={implicit} onChange={(e) => setImplicit(e.target.checked)} />{flux && <Bifa eticheta="Folosit" checked={activ} onChange={(e) => setActiv(e.target.checked)} />}</div>
      <div className="mt-6 flex flex-wrap items-center gap-4"><button className="buton" disabled={lucreaza}>{flux ? 'Salvează fluxul' : 'Adaugă fluxul'}</button><p role="status" className="text-[0.95rem]">{r.eroare ? <Problema>{r.eroare}</Problema> : r.gata ? <span className="text-stins">Salvat</span> : null}</p></div>
    </form>
  )
}
