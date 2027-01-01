'use client'
import { useState, useTransition, type ReactNode } from 'react'
import { actGasita, actScoateDinLista } from '@/actions/stoc'
import { CampNumar } from '@/components/CampNumar'
import { Problema } from '@/components/Formular'
import { dimensiuni, Placa } from '@/components/Placa'
import { Scaner } from '@/components/Scaner'
import { Semn } from '@/components/Stare'
import type { fisaInventar, Scanata } from '@/servicii/inventar'

type Fisa = Awaited<ReturnType<typeof fisaInventar>>
const intreg = (t: string) => (/^\d{1,6}$/.test(t) ? Number(t) : null)
const NOTA = { noua: null, repetata: ['plin', 'Era deja numărată'], alt_depozit: ['galben', 'Trecută în alt depozit, o mut aici la închidere'], iesita: ['rosu', 'În evidență apare ca ieșită din stoc'] } as const

export function Numaratoare({ id, depozit, total, gasite, lipsa, children }: { id: string; depozit: string; total: number; gasite: Fisa['gasite']; lipsa: Fisa['lipsa']; children: ReactNode }) {
  const [raft, setRaft] = useState('')
  const [ultima, setUltima] = useState<Scanata | null>(null)
  const [eroare, setEroare] = useState('')
  const [lucreaza, porneste] = useTransition()
  const trimite = (cod: string, bucati?: number) => porneste(async () => {
    const r = await actGasita(id, cod, { raft, bucati })
    setEroare(r.eroare ?? '')
    if (r.placa) setUltima(r.placa)
  })
  const rafturi = [...Map.groupBy(lipsa, (p) => p.raft)].sort(([a], [b]) => a.localeCompare(b, 'ro'))
  return (
    <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[24rem_1fr]">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <p className="text-stins">Inventar, {depozit}</p>
        <h1 className="mt-1">{gasite.length} <span className="text-stins">din {total}</span></h1>
        <label className="mt-6 mb-5 block"><span className="eticheta">Raftul la care ești acum</span><input className="camp" value={raft} maxLength={40} onChange={(e) => setRaft(e.target.value)} placeholder="gol păstrează locul din evidență" /></label>
        <Scaner onCod={(c) => trimite(c)} buton="Am găsit-o" ocupat={lucreaza} />
        <div role="status" className="mt-4 min-h-24 border-t pt-4">
          {eroare ? <Problema>{eroare}</Problema> : ultima && (
            <>
              <p className="text-2xl font-medium">{ultima.cod}</p>
              <p className="text-stins">{ultima.nume}, {dimensiuni(ultima)}</p>
              {NOTA[ultima.nota] && <p className="mt-1"><Semn fel={NOTA[ultima.nota]![0]}><span className="whitespace-normal">{NOTA[ultima.nota]![1]}</span></Semn></p>}
              {ultima.fel === 'dale' && <NumarDale key={`${ultima.cod}/${ultima.numarate}`} valoare={ultima.numarate} scriptic={ultima.bucati} onSalveaza={(n) => trimite(ultima.cod, n)} />}
            </>
          )}
        </div>
      </div>
      <div className="grid content-start gap-12">
        <section>
          <h2>De găsit</h2>
          {lipsa.length === 0 ? <p className="mt-3"><Semn fel="verde">Ai găsit tot ce trebuia să fie aici.</Semn></p> : rafturi.map(([r, placi]) => (
            <div key={r} className="mt-5"><h3 className="text-stins">{r || 'Fără raft'}</h3>
              <ul className="mt-2 border-t [--mm:0.018px]">{placi.map((p) => (
                <li key={p.cod} className="grid grid-cols-[3.9rem_1fr_auto] items-center gap-4 border-b py-2.5"><Placa p={p} /><span className="min-w-0"><span className="font-medium">{p.cod}</span><span className="block text-[0.95rem] text-stins">{p.nume}, {dimensiuni(p)}{p.fel === 'dale' && `, ${p.bucati} buc`}</span></span><button type="button" className="buton buton-mic" disabled={lucreaza} onClick={() => trimite(p.cod)}>E aici</button></li>
              ))}</ul></div>
          ))}
        </section>
        {gasite.length > 0 && (
          <section>
            <h2>Găsite</h2>
            <ul className="mt-4 border-t">{gasite.map((p) => (
              <li key={p.cod} className="grid grid-cols-[1fr_auto] items-center gap-4 border-b py-2.5"><span><span className="font-medium">{p.cod}</span>{p.fel === 'dale' && `, ${p.numarate} buc`}<span className="block text-[0.95rem] text-stins">{p.nume}{p.raft && `, ${p.raft}`}</span>{NOTA[p.nota] && <span className="text-[0.95rem]"><Semn fel={NOTA[p.nota]![0]}><span className="whitespace-normal">{NOTA[p.nota]![1]}</span></Semn></span>}</span><button type="button" aria-label={`Scoate ${p.cod} din listă`} disabled={lucreaza} className="h-10 px-2 text-stins hover:text-text" onClick={() => porneste(async () => { await actScoateDinLista(id, p.cod); if (ultima?.cod === p.cod) setUltima(null) })}>×</button></li>
            ))}</ul>
          </section>
        )}
        <div className="max-w-xs">{children}</div>
      </div>
    </div>
  )
}

function NumarDale({ valoare, scriptic, onSalveaza }: { valoare: number; scriptic: number; onSalveaza: (n: number) => void }) {
  const [n, setN] = useState(valoare)
  return (
    <div className="mt-3 grid grid-cols-[1fr_auto] items-end gap-4">
      <label><span className="eticheta">Câte ai numărat, {scriptic} în evidență</span><CampNumar valoare={n} citeste={intreg} scrie={String} max={100_000} onValoare={setN} /></label>
      <button type="button" className="buton" disabled={!n || n === valoare} onClick={() => onSalveaza(n)}>Salvează</button>
    </div>
  )
}
