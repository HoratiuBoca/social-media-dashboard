'use client'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { actTaie } from '@/actions/stoc'
import { CampNumar } from '@/components/CampNumar'
import { Alege } from '@/components/campuri'
import { Problema } from '@/components/Formular'
import { formatCant, mmInCm, parseMm } from '@/lib/numere'
import { mpSutimi, problemaTaiere, suprafataMm2 } from '@/lib/stoc'

type Rest = { k: number; lungimeMm: number; latimeMm: number; bucati: number; raft: string }
const intreg = (t: string) => (/^\d{1,2}$/.test(t) ? Number(t) : null)

export function Taiere({ cod, placa, raft, lucrare, lucrari }: { cod: string; placa: { lungimeMm: number; latimeMm: number }; raft: string; lucrare: string; lucrari: { id: string; nume: string }[] }) {
  const [resturi, setResturi] = useState<Rest[]>([])
  const [ofertaId, setOfertaId] = useState(lucrare)
  const [r, setR] = useState<{ eroare?: string; coduri?: string[] }>({})
  const [lucreaza, porneste] = useTransition()
  const schimba = (k: number, x: Partial<Rest>) => setResturi((l) => l.map((y) => (y.k === k ? { ...y, ...x } : y)))
  const total = suprafataMm2({ ...placa, bucati: 1 }), raman = resturi.reduce((a, x) => a + suprafataMm2(x), 0)
  const problema = problemaTaiere(placa, resturi)
  const complete = resturi.every((x) => x.lungimeMm && x.latimeMm && x.bucati)

  if (r.coduri) return <div>{r.coduri.length === 0 ? <p>{cod} a fost tăiată, fără resturi.</p> : <><p>Resturile au primit codurile {r.coduri.map((c, i) => <span key={c}>{i > 0 && ', '}<Link href={`/stoc/${c}`} className="legatura">{c}</Link></span>)}.</p><p className="mt-4"><a href={`/stoc/etichete?coduri=${r.coduri.join(',')}`} target="_blank" className="buton">Tipărește etichetele</a></p></>}</div>
  return (
    <div>
      <Alege eticheta="Lucrarea" value={ofertaId} onChange={(e) => setOfertaId(e.target.value)}><option value="">Fără lucrare</option>{lucrari.map((l) => <option key={l.id} value={l.id}>{l.nume}</option>)}</Alege>
      <p className="mt-5 text-stins">{resturi.length ? 'Ce rămâne și merită păstrat:' : 'Placa iese din stoc. Dacă rămâne ceva de păstrat, adaugă fiecare rest.'}</p>
      <ul>
        {resturi.map((x, i) => (
          <li key={x.k} className="grid grid-cols-[1fr_1fr_3rem_4rem_auto] items-end gap-3 pt-3">
            <label><span className="eticheta">Lung. cm</span><CampNumar autoFocus valoare={x.lungimeMm} citeste={parseMm} scrie={mmInCm} max={10_000} onValoare={(n) => schimba(x.k, { lungimeMm: n })} /></label>
            <label><span className="eticheta">Lăț. cm</span><CampNumar valoare={x.latimeMm} citeste={parseMm} scrie={mmInCm} max={10_000} onValoare={(n) => schimba(x.k, { latimeMm: n })} /></label>
            <label><span className="eticheta">Buc</span><CampNumar valoare={x.bucati} citeste={intreg} scrie={String} max={50} onValoare={(n) => schimba(x.k, { bucati: n })} /></label>
            <label><span className="eticheta">Raft</span><input className="camp" value={x.raft} maxLength={40} onChange={(e) => schimba(x.k, { raft: e.target.value })} /></label>
            <button type="button" aria-label={`Scoate restul ${i + 1}`} className="h-10 px-1 text-stins hover:text-text" onClick={() => setResturi((l) => l.filter((y) => y.k !== x.k))}>×</button>
          </li>
        ))}
      </ul>
      <button type="button" className="legatura mt-4" onClick={() => setResturi((l) => [...l, { k: (l.at(-1)?.k ?? 0) + 1, lungimeMm: 0, latimeMm: 0, bucati: 1, raft }])}>Adaugă un rest</button>
      <p className="mt-5 border-t pt-3">În lucrare merg {formatCant(mpSutimi(Math.max(0, total - raman)))} mp din {formatCant(mpSutimi(total))}{raman > 0 && `, înapoi în stoc ${formatCant(mpSutimi(raman))} mp`}.</p>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button type="button" className="buton buton-rosu" disabled={lucreaza || !complete || !!problema} onClick={() => porneste(async () => setR(await actTaie(cod, { ofertaId: ofertaId || null, resturi: resturi.map(({ k: _, ...x }) => x) })))}>{lucreaza ? 'Se salvează…' : `Taie ${cod}`}</button>
        <p role="status" className="text-[0.95rem]">{r.eroare ? <Problema>{r.eroare}</Problema> : complete && problema ? <Problema>{problema}</Problema> : null}</p>
      </div>
    </div>
  )
}
