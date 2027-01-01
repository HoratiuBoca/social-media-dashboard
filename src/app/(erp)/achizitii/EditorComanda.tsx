'use client'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { actComanda } from '@/actions/achizitii'
import { CampNumar } from '@/components/CampNumar'
import { Alege, Bifa, Camp, Text } from '@/components/campuri'
import { Problema } from '@/components/Formular'
import { formatBani, formatCant, formatCurs, mmInCm, parseCurs, parseMm, type Moneda } from '@/lib/numere'
import { mpSutimi, suprafataMm2, valoareBani, type FelPlaca } from '@/lib/stoc'

type Linie = { k: string; variantaId: string; fel: FelPlaca; lungimeMm: number; latimeMm: number; bucati: number; pretBani: number }
export type ComandaEditata = { furnizorId: string; depozitId: string; moneda: Moneda; curs: number; consignatie: boolean; sosireLa: string; note: string; linii: Linie[] }
type Furnizor = { id: string; nume: string; moneda: Moneda }
const intreg = (t: string) => (/^\d{1,6}$/.test(t) ? Number(t) : null)
const linieNoua = (fel: FelPlaca = 'placa'): Linie => ({ k: crypto.randomUUID(), variantaId: '', fel, lungimeMm: 0, latimeMm: 0, bucati: 1, pretBani: 0 })

export function EditorComanda({ id, comanda, furnizori, depozite, pietre, curs }: { id: string | null; comanda?: ComandaEditata; furnizori: Furnizor[]; depozite: { id: string; nume: string }[]; pietre: { id: string; nume: string }[]; curs: number }) {
  const router = useRouter()
  const [c, setC] = useState<ComandaEditata>(() => comanda ?? { furnizorId: '', depozitId: depozite[0]?.id ?? '', moneda: 'EUR', curs, consignatie: false, sosireLa: '', note: '', linii: [linieNoua()] })
  const [mesaj, setMesaj] = useState<{ eroare?: string; gata?: boolean }>({})
  const [lucreaza, porneste] = useTransition()
  const schimba = (x: Partial<ComandaEditata>) => { setC((v) => ({ ...v, ...x })); setMesaj({}) }
  const linie = (k: string, x: Partial<Linie>) => schimba({ linii: c.linii.map((l) => (l.k === k ? { ...l, ...x } : l)) })
  const mm2 = c.linii.reduce((a, l) => a + suprafataMm2(l), 0)
  const valoare = c.linii.reduce((a, l) => a + valoareBani(suprafataMm2(l), l.pretBani), 0)
  const salveaza = (trimite: boolean) => porneste(async () => {
    const r = await actComanda(id, { ...c, sosireLa: c.sosireLa || null, linii: c.linii.map(({ k: _, ...l }) => ({ ...l, id: null })) }, trimite)
    setMesaj(r.eroare ? { eroare: r.eroare } : { gata: true })
    if (r.id && r.id !== id) router.replace(`/achizitii/${r.id}`)
  })
  return (
    <div>
      <div className="grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
        <Alege eticheta="Furnizor" value={c.furnizorId} onChange={(e) => schimba({ furnizorId: e.target.value, moneda: furnizori.find((f) => f.id === e.target.value)?.moneda ?? c.moneda })} className="col-span-2"><option value="">Alege furnizorul</option>{furnizori.map((f) => <option key={f.id} value={f.id}>{f.nume}</option>)}</Alege>
        <Alege eticheta="Se descarcă la" value={c.depozitId} onChange={(e) => schimba({ depozitId: e.target.value })}>{depozite.map((d) => <option key={d.id} value={d.id}>{d.nume}</option>)}</Alege>
        <Camp eticheta="Sosire estimată" type="date" value={c.sosireLa} onChange={(e) => schimba({ sosireLa: e.target.value })} />
        <Alege eticheta="Moneda" value={c.moneda} onChange={(e) => schimba({ moneda: e.target.value as Moneda })}><option>EUR</option><option>RON</option></Alege>
        {c.moneda === 'EUR' ? <label><span className="eticheta">Lei pentru un euro</span><CampNumar valoare={c.curs} citeste={parseCurs} scrie={formatCurs} max={200_000} className="!text-left" onValoare={(n) => schimba({ curs: n })} /></label> : <span />}
        <Bifa eticheta="Marfă în consignație" checked={c.consignatie} onChange={(e) => schimba({ consignatie: e.target.checked })} className="col-span-2 self-end pb-2" />
      </div>

      <h2 className="mt-14">Ce comanzi</h2>
      <ul className="mt-4 border-t border-linie-tare">
        {c.linii.map((l, i) => (
          <li key={l.k} className="grid grid-cols-6 items-end gap-x-4 gap-y-4 border-b py-5 lg:grid-cols-[minmax(0,3fr)_6rem_5.5rem_5.5rem_4.5rem_6.5rem_minmax(8.5rem,1fr)_1.5rem]">
            <Alege eticheta="Piatra" value={l.variantaId} onChange={(e) => linie(l.k, { variantaId: e.target.value })} className="col-span-4 lg:col-span-1"><option value="">Alege din catalog</option>{pietre.map((p) => <option key={p.id} value={p.id}>{p.nume}</option>)}</Alege>
            <Alege eticheta="Ce este" value={l.fel} onChange={(e) => linie(l.k, { fel: e.target.value as FelPlaca })} className="col-span-2 lg:col-span-1"><option value="placa">Plăci</option><option value="dale">Dale</option></Alege>
            <label className="col-span-2 lg:col-span-1"><span className="eticheta">Lung. cm</span><CampNumar valoare={l.lungimeMm} citeste={parseMm} scrie={mmInCm} max={10_000} onValoare={(n) => linie(l.k, { lungimeMm: n })} /></label>
            <label className="col-span-2 lg:col-span-1"><span className="eticheta">Lăț. cm</span><CampNumar valoare={l.latimeMm} citeste={parseMm} scrie={mmInCm} max={10_000} onValoare={(n) => linie(l.k, { latimeMm: n })} /></label>
            <label className="col-span-2 lg:col-span-1"><span className="eticheta">Bucăți</span><CampNumar valoare={l.bucati} citeste={intreg} scrie={String} max={100_000} onValoare={(n) => linie(l.k, { bucati: n })} /></label>
            <label className="col-span-3 lg:col-span-1"><span className="eticheta">{c.moneda}/mp</span><CampNumar valoare={l.pretBani} max={100_000_000} onValoare={(n) => linie(l.k, { pretBani: n })} /></label>
            <p className="cifre col-span-2 pb-2 text-right lg:col-span-1">{formatBani(valoareBani(suprafataMm2(l), l.pretBani), c.moneda)}<span className="block text-sm text-stins">{formatCant(mpSutimi(suprafataMm2(l)))} mp</span></p>
            <button type="button" aria-label={`Scoate linia ${i + 1}`} className="h-10 text-right text-stins hover:text-text" onClick={() => schimba({ linii: c.linii.filter((x) => x.k !== l.k) })}>×</button>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap items-baseline justify-between gap-4">
        <button type="button" className="legatura" onClick={() => schimba({ linii: [...c.linii, { ...linieNoua(c.linii.at(-1)?.fel), lungimeMm: c.linii.at(-1)?.lungimeMm ?? 0, latimeMm: c.linii.at(-1)?.latimeMm ?? 0 }] })}>Adaugă o linie</button>
        <p className="text-xl font-medium">{formatCant(mpSutimi(mm2))} mp, {formatBani(valoare, c.moneda)}</p>
      </div>
      <Text eticheta="Note pentru furnizor" rows={3} value={c.note} maxLength={2000} onChange={(e) => schimba({ note: e.target.value })} className="mt-10 max-w-2xl" />
      <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3">
        <button type="button" className="buton buton-rosu" disabled={lucreaza} onClick={() => salveaza(true)}>Salvează și marchează trimisă</button>
        <button type="button" className="buton" disabled={lucreaza} onClick={() => salveaza(false)}>Salvează ciorna</button>
        {id && <a href={`/achizitii/${id}/pdf`} target="_blank" className="legatura">Vezi PDF</a>}
        <p role="status" className="text-[0.95rem]">{lucreaza ? 'Se salvează…' : mesaj.eroare ? <Problema>{mesaj.eroare}</Problema> : mesaj.gata ? <span className="text-stins">Salvat</span> : null}</p>
      </div>
    </div>
  )
}
