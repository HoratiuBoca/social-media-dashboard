'use client'
import Link from 'next/link'
import { useRef, useState, useTransition } from 'react'
import { actMutaSarcina, actSarcina } from '@/actions/lucrari'
import { Problema } from '@/components/Formular'
import { FormSarcina } from '@/components/lucrari/FormSarcina'
import { Semn } from '@/components/Stare'
import { interval, perioada, ziLunga } from '@/lib/data'
import { formatCant } from '@/lib/numere'
import { FELURI_SARCINA, NUME_FEL_SARCINA } from '@/lib/program'
import type { Saptamana as Date_, SarcinaInProgram } from '@/servicii/program'

export type Vedere = 'oameni' | 'utilaje' | 'fel'
type Rand = { id: string | null; nume: string; sub?: string; mpPeZi?: number | null; sarcini: SarcinaInProgram[] }
type Trasa = { s: SarcinaInProgram; rand: string | null; zi: string }

function randuri(d: Date_, vedere: Vedere): Rand[] {
  if (vedere === 'fel') return FELURI_SARCINA.map((f) => ({ id: f, nume: NUME_FEL_SARCINA[f], sarcini: d.sarcini.filter((s) => s.fel === f) })).filter((r) => r.id !== 'alta' || r.sarcini.length)
  if (vedere === 'utilaje') {
    const ale = d.sarcini.filter((s) => s.fel === 'atelier' || s.utilajId)
    const stiute = new Set(d.utilaje.map((m) => m.id))
    const fara = ale.filter((s) => !s.utilajId || !stiute.has(s.utilajId))
    return [...d.utilaje.map((m) => ({ id: m.id, nume: m.nume, sub: m.mpPeZi ? `${formatCant(m.mpPeZi)} mp pe zi` : '', mpPeZi: m.mpPeZi, sarcini: ale.filter((s) => s.utilajId === m.id) })), ...(fara.length || !d.utilaje.length ? [{ id: null, nume: 'Fără utilaj', sarcini: fara }] : [])]
  }
  const fara = d.sarcini.filter((s) => !s.oameni.length)
  return [...(fara.length ? [{ id: null, nume: 'Fără nimeni', sarcini: fara }] : []), ...d.oameni.map((o) => ({ id: o.id, nume: o.nume, sarcini: d.sarcini.filter((s) => s.oameni.some((x) => x.id === o.id)) }))]
}

/** Pune barele pe cât mai puține rânduri, fără să se calce. */
function aseaza(sarcini: SarcinaInProgram[], zile: string[]) {
  const pana: number[] = []
  return sarcini.flatMap((s) => {
    const k = s.lucru.map((z) => zile.indexOf(z)).filter((i) => i >= 0)
    return k.length ? [{ s, a: Math.min(...k), b: Math.max(...k) }] : []
  }).sort((x, y) => x.a - y.a || y.b - x.b).map((x) => {
    let r = pana.findIndex((p) => p < x.a)
    if (r < 0) r = pana.length
    pana[r] = x.b
    return { ...x, r }
  })
}

const CULOARE = { programata: 'border-linie-tare bg-ridicat hover:border-text', inceputa: 'border-rosu bg-ridicat hover:border-text', gata: 'border-linie bg-fond text-stins hover:border-linie-tare' } as const
const oreScurt = (s: SarcinaInProgram) => [s.nume, interval(s.ora, s.oraPana)].filter(Boolean).join(', ')

export function Saptamana({ d, vedere, azi }: { d: Date_; vedere: Vedere; azi: string }) {
  const [trasa, setTrasa] = useState<Trasa | null>(null)
  const [peste, setPeste] = useState('')
  const [eroare, setEroare] = useState('')
  const [deschisa, setDeschisa] = useState<string | null>(null)
  const [lucreaza, porneste] = useTransition()
  const dialog = useRef<HTMLDialogElement>(null)
  const zile = d.zile.map((z) => z.zi)
  const arata = (s: SarcinaInProgram) => { if (!s.vede) return; setDeschisa(s.id); dialog.current?.showModal() }
  const primeste = (r: Rand, zi: string) => !!trasa && (vedere !== 'fel' || r.id === trasa.rand) && (zi === trasa.zi || (zi >= azi && !d.zile.find((z) => z.zi === zi)?.blocata))
  const lasa = (r: Rand, zi: string) => {
    const t = trasa
    setTrasa(null); setPeste('')
    if (!t || !primeste(r, zi) || (zi === t.zi && r.id === t.rand)) return
    setEroare('')
    porneste(async () => {
      const unde = { dela: zi === t.zi ? t.s.dela : zi, ...(vedere === 'utilaje' ? { utilajId: r.id } : {}), ...(vedere === 'oameni' ? { om: { dinId: t.rand, inId: r.id } } : {}) }
      try { const x = await actMutaSarcina(t.s.id, unde); setEroare(x?.eroare ?? '') } catch { setEroare('Nu s-a mutat. Verifică internetul și încearcă din nou.') }
    })
  }
  const s = d.sarcini.find((x) => x.id === deschisa)
  const coloane = { gridTemplateColumns: `minmax(8.5rem,11rem) repeat(${zile.length}, minmax(7.5rem, 1fr))` }
  return (
    <div>
      <p role="status" className="min-h-6 text-[0.95rem]">{eroare ? <Problema>{eroare}</Problema> : lucreaza ? <span className="text-stins">Se mută…</span> : null}</p>

      {/* Calendarul, pe ecran lat */}
      <div className={`mt-2 overflow-x-auto max-md:hidden ${lucreaza ? 'opacity-60' : ''}`}>
        <div className="min-w-[46rem]">
          <div className="grid border-b border-linie-tare" style={coloane}>
            <span />
            {d.zile.map((z) => (
              <div key={z.zi} className={`border-l px-2.5 pb-2.5 ${z.zi === azi ? 'text-text' : 'text-stins'}`}>
                <span className={`block border-t-2 pt-2 ${z.zi === azi ? 'border-rosu' : 'border-transparent'}`}>{ziLunga(z.zi).split(',')[0]!.slice(0, 2)} <span className="text-lg font-medium text-text">{Number(z.zi.slice(8))}</span></span>
                <span className="cifre block truncate text-sm">{z.libera ? z.motiv || 'liber' : z.mp > 0 ? `${formatCant(z.mp)} mp` : ' '}</span>
              </div>
            ))}
          </div>
          {randuri(d, vedere).map((r) => {
            const bare = aseaza(r.sarcini, zile)
            const linii = Math.max(1, ...bare.map((b) => b.r + 1))
            return (
              <div key={r.id ?? 'fara'} className="grid gap-y-1 border-b py-1.5" style={{ ...coloane, gridTemplateRows: `repeat(${linii}, minmax(3.25rem, auto))${r.mpPeZi ? ' auto' : ''}` }}>
                <div className="pr-3" style={{ gridColumn: 1, gridRow: `1 / span ${linii}` }}><span className="block pt-1 leading-tight font-medium">{r.nume}</span>{r.sub && <span className="cifre text-sm text-stins">{r.sub}</span>}</div>
                {d.zile.map((z, i) => {
                  const cheie = `${r.id}/${z.zi}`, bun = trasa && primeste(r, z.zi)
                  return <div key={z.zi} style={{ gridColumn: i + 2, gridRow: '1 / -1' }} className={`-my-1.5 border-l ${z.libera ? 'bg-panou' : ''} ${bun && peste === cheie ? 'bg-ridicat outline-1 -outline-offset-1 outline-text' : ''}`}
                    onDragOver={(e) => { if (bun) { e.preventDefault(); if (peste !== cheie) setPeste(cheie) } }} onDrop={(e) => { e.preventDefault(); lasa(r, z.zi) }} />
                })}
                {bare.map(({ s: x, a, b, r: linie }) => (
                  <button key={x.id} type="button" disabled={!x.vede} draggable={x.conduce && x.stare !== 'gata' && x.vede}
                    onDragStart={(e) => {
                      const c = e.currentTarget.getBoundingClientRect(), i = a + Math.min(b - a, Math.floor(((e.clientX - c.left) / c.width) * (b - a + 1)))
                      e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', x.titlu)
                      // Abia după ce browserul a prins bara: altfel o pierde când nu mai primește mouse-ul.
                      setTimeout(() => setTrasa({ s: x, rand: r.id, zi: zile[i]! }))
                    }}
                    onDragEnd={() => { setTrasa(null); setPeste('') }} onClick={() => arata(x)} title={x.vede ? `${x.titlu}, ${oreScurt(x)}` : undefined}
                    style={{ gridColumn: `${a + 2} / ${b + 3}`, gridRow: linie + 1 }} className={`mx-1 min-w-0 border px-2 py-1 text-left text-[0.9rem] leading-snug ${x.vede ? CULOARE[x.stare] : 'border-dashed border-linie text-stins'} ${x.intarziata ? 'border-galben' : ''} ${trasa ? 'pointer-events-none' : ''} ${trasa?.s.id === x.id ? 'opacity-50' : ''}`}>
                    <span className="flex items-baseline gap-1.5 font-medium">{x.stare === 'inceputa' && <span className="semn border-rosu bg-rosu"><span className="sr-only">în lucru</span></span>}{x.stare === 'gata' && <span className="semn bg-current"><span className="sr-only">gata</span></span>}<span className="truncate">{x.titlu}</span></span><span className="flex items-baseline gap-1.5"><span className="truncate">{oreScurt(x)}</span>{x.confirmare === 'confirmata' && x.stare === 'programata' && <span className="semn border-verde bg-verde" title="Confirmat de client"><span className="sr-only">confirmat</span></span>}{x.confirmare === 'alta_zi' && <span className="semn border-galben bg-galben" title="Clientul cere altă zi"><span className="sr-only">clientul cere altă zi</span></span>}</span>
                  </button>
                ))}
                {r.mpPeZi ? d.zile.map((z, i) => {
                  const mp = r.sarcini.filter((x) => x.lucru.includes(z.zi)).reduce((t, x) => t + x.mpZi, 0)
                  return mp ? <span key={z.zi} style={{ gridColumn: i + 2, gridRow: linii + 1 }} className={`cifre px-2.5 text-sm ${mp > r.mpPeZi! ? 'text-galben' : 'text-stins'}`}>{formatCant(mp)} mp{mp > r.mpPeZi! && ', peste'}</span> : null
                }) : null}
              </div>
            )
          })}
        </div>
      </div>

      {/* Lista pe zile, pe telefon */}
      <div className="grid gap-9 md:hidden">
        {d.zile.map((z) => {
          const ale = d.sarcini.filter((x) => x.lucru.includes(z.zi))
          return (
            <section key={z.zi}>
              <h2 className={`flex items-baseline justify-between border-b pb-2 first-letter:uppercase ${z.zi === azi ? 'border-rosu' : 'border-linie-tare'}`}><span className="first-letter:uppercase">{ziLunga(z.zi)}</span><span className="cifre text-base font-normal text-stins">{z.libera ? z.motiv || 'liber' : z.mp > 0 && `${formatCant(z.mp)} mp`}</span></h2>
              {ale.length ? <ul>{ale.map((x) => <li key={x.id} className="border-b"><button type="button" disabled={!x.vede} onClick={() => arata(x)} className="grid w-full grid-cols-[1fr_auto] gap-x-4 py-3 text-left"><span className="font-medium">{x.titlu}</span><span className="text-stins">{interval(x.ora, x.oraPana)}</span>
                <span className="col-span-2 text-stins">{x.stare === 'inceputa' ? <span className="text-text"><Semn fel="rosu">{x.nume}</Semn></span> : x.nume}{x.oameni.length > 0 && `, ${x.oameni.map((o) => o.nume).join(', ')}`}</span></button></li>)}</ul> : <p className="py-3 text-stins">{z.libera ? 'Nu se lucrează.' : 'Nimic programat.'}</p>}
            </section>
          )
        })}
      </div>

      <dialog ref={dialog} aria-label="Sarcina" onClose={() => setDeschisa(null)} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }} className="m-auto max-h-[calc(100dvh-2rem)] w-[min(38rem,calc(100vw-2rem))] border border-linie-tare bg-fond">
        {s && <div className="p-[clamp(1.25rem,4vw,2rem)]">
          <div className="flex items-start justify-between gap-6"><div><p className="cifre text-stins">{s.numar}, {s.client}</p><h2 className="mt-1">{s.titlu}</h2></div><button type="button" className="buton buton-mic" onClick={() => dialog.current?.close()}>Închide</button></div>
          <p className="mt-2 text-stins">{[perioada(s.dela, s.panaLa), interval(s.ora, s.oraPana), s.mp > 0 && s.fel === 'atelier' && `${formatCant(s.mp)} mp`, s.adresa].filter(Boolean).join(', ')}</p>
          <p className="mt-4 flex flex-wrap gap-3"><Link className="buton buton-mic" href={`/lucrari/${s.lucrareId}`}>Lucrarea</Link><Link className="buton buton-mic" href={`/sarcini/${s.id}`}>Fișa pasului</Link></p>
          {s.conduce && s.stare !== 'gata' ? <div className="mt-7 border-t pt-6"><FormSarcina key={`${s.id}${s.dela}${s.zile}`} actiune={actSarcina.bind(null, s.id)} s={s} utilaje={d.utilaje} oameni={d.toti} azi={azi} /></div>
            : <p className="mt-5">{[s.nume, s.oameni.map((o) => o.nume).join(', '), s.stare === 'gata' && 'gata'].filter(Boolean).join(', ')}{s.note && <span className="mt-2 block text-stins">{s.note}</span>}</p>}
        </div>}
      </dialog>
    </div>
  )
}
