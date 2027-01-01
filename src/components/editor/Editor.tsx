'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { actRenuntaLaAct } from '@/actions/lucrari'
import { actSalveaza, actTrimite } from '@/actions/oferte'
import { Actiune } from '@/components/Actiune'
import { CampNumar } from '@/components/CampNumar'
import { Problema } from '@/components/Formular'
import { formatBani, formatProcent, formatSuma, type Moneda } from '@/lib/numere'
import { calculeazaOferta, reducereEfectivaBp, totalPachet } from '@/lib/oferta/calcul'
import { aseazaAlegeri, copiazaLinie, copiazaPachet, linieDin, muta, referintaDin } from '@/lib/oferta/modificari'
import { linieNoua, pachetNou, type CorpOferta, type Linie, type Pachet } from '@/lib/oferta/tipuri'
import type { AntetOferta, ArticolOferta } from '@/servicii/oferte'
import { AlegeArticol } from './AlegeArticol'
import { Conditii } from './Conditii'
import { AntetLinii, RandLinie } from './RandLinie'

export type OfertaEditor = AntetOferta & { id: string; numar: string; versiune: number; rev: number; stare: string; clientId: string; moneda: Moneda; curs: number; cotaTvaBp: number; preturiCuTva: boolean; corp: CorpOferta }
type Props = { oferta: OfertaEditor; catalog: ArticolOferta[]; costuri: boolean; limitaBp: number | null; clienti: { id: string; nume: string }[]; act?: { nr: number; lucrareId: string; lucrare: string; inainteBani: number } }

type Rev = { current: number }
/** Ce era pe ecran la ieșirea din ofertă și salvarea aflată pe drum. La revenire rapidă pornim de aici, nu din pagina veche. */
const plecari = new Map<string, { oferta: OfertaEditor; rev: Rev; gata: Promise<boolean> }>()

/** Ține foaia deschisă cât timp salvările sunt ale ei și o reîncarcă dacă oferta s-a schimbat din altă parte. */
export function Editor(p: Props) {
  const [inceput] = useState(() => {
    const v = plecari.get(p.oferta.id)
    return v && v.rev.current >= p.oferta.rev ? v : { oferta: p.oferta, rev: { current: p.oferta.rev }, gata: Promise.resolve(true) }
  })
  const [foaie, setFoaie] = useState({ nr: 0, oferta: inceput.oferta })
  const inlocuita = useRef(false)
  const { refresh } = useRouter()
  useEffect(() => { void inceput.gata.then(() => refresh()) }, [inceput, refresh])
  useEffect(() => {
    if (p.oferta.rev <= inceput.rev.current) return
    inceput.rev.current = p.oferta.rev
    inlocuita.current = true
    setFoaie((f) => ({ nr: f.nr + 1, oferta: p.oferta }))
  }, [p.oferta, inceput])
  return <Foaie key={foaie.nr} {...p} oferta={foaie.oferta} rev={inceput.rev} gata={inceput.gata} inlocuita={inlocuita} />
}

type Tinta = { pachet: string; linie?: string; muchie?: boolean }

function Foaie({ oferta: o, catalog, costuri, limitaBp, clienti, act, rev, gata, inlocuita }: Props & { rev: Rev; gata: Promise<boolean>; inlocuita: { current: boolean } }) {
  const [corp, setCorp] = useState(o.corp)
  const [antet, setAntet] = useState<AntetOferta>({ titlu: o.titlu, santier: o.santier, note: o.note, valabilaPana: o.valabilaPana, discountBp: o.discountBp })
  const [tinta, setTinta] = useState<Tinta | null>(null)
  const [anulare, setAnulare] = useState<{ mesaj: string; corp: CorpOferta } | null>(null)
  const [salvare, setSalvare] = useState<{ fel: 'gata' | 'lucreaza' | 'eroare'; mesaj?: string }>({ fel: 'gata' })
  const [trimite, setTrimite] = useState<string | null>(null)
  const ultima = useRef({ corp, antet })
  const murdar = useRef(false)
  const coada = useRef(gata)
  const ceas = useRef<ReturnType<typeof setTimeout>>(undefined)
  const foaie = useRef<HTMLDivElement>(null)

  const salveaza = () => {
    clearTimeout(ceas.current)
    coada.current = coada.current.then(async () => {
      if (!murdar.current) return true
      murdar.current = false
      setSalvare({ fel: 'lucreaza' })
      try {
        const r = await actSalveaza(o.id, rev.current, { ...ultima.current.antet, corp: ultima.current.corp })
        if (r.ok) { rev.current = r.rev; if (!murdar.current) setSalvare({ fel: 'gata' }); return true }
        murdar.current = true
        setSalvare({ fel: 'eroare', mesaj: r.mesaj })
      } catch {
        murdar.current = true
        setSalvare({ fel: 'eroare', mesaj: 'Nu s-a salvat. Verifică internetul și încearcă din nou.' })
      }
      return false
    })
    return coada.current
  }
  const peUltima = useRef(salveaza)
  useEffect(() => { peUltima.current = salveaza })
  useEffect(() => {
    const inchide = (e: BeforeUnloadEvent) => { if (murdar.current) { void peUltima.current(); e.preventDefault() } }
    addEventListener('beforeunload', inchide)
    void gata.then((ok) => { if (!ok) programeaza() })
    return () => {
      removeEventListener('beforeunload', inchide)
      if (inlocuita.current) { inlocuita.current = false; return }
      plecari.set(o.id, { oferta: { ...o, ...ultima.current.antet, corp: ultima.current.corp }, rev, gata: peUltima.current() })
    }
    // Doar la deschiderea și la închiderea foii.
  }, [])

  const programeaza = () => { murdar.current = true; setTrimite(null); setSalvare({ fel: 'lucreaza' }); clearTimeout(ceas.current); ceas.current = setTimeout(() => void peUltima.current(), 800) }
  const modifica = (f: (c: CorpOferta) => CorpOferta, mesaj?: string) => {
    const vechi = ultima.current.corp
    const nou = aseazaAlegeri(f(vechi))
    ultima.current = { ...ultima.current, corp: nou }
    setCorp(nou); setAnulare(mesaj ? { mesaj, corp: vechi } : null); programeaza()
  }
  const puneAntet = (x: Partial<AntetOferta>) => {
    const nou = { ...ultima.current.antet, ...x }
    ultima.current = { ...ultima.current, antet: nou }
    setAntet(nou); programeaza()
  }
  const pachet = (id: string, f: (p: Pachet) => Pachet, mesaj?: string) => modifica((c) => ({ pachete: c.pachete.map((p) => (p.id === id ? f(p) : p)) }), mesaj)
  const linie = (pid: string, lid: string, f: (l: Linie) => Linie, mesaj?: string) => pachet(pid, (p) => ({ ...p, linii: p.linii.map((l) => (l.id === lid ? f(l) : l)) }), mesaj)

  const alege = (a: ArticolOferta) => {
    const t = tinta!
    if (t.muchie) linie(t.pachet, t.linie!, (l) => ({ ...l, muchie: referintaDin(a) }))
    else if (t.linie) linie(t.pachet, t.linie, (l) => linieDin(a, l))
    else pachet(t.pachet, (p) => ({ ...p, linii: [...p.linii, linieDin(a)] }))
    setTinta(null)
  }
  const gresit = () => {
    const el = foaie.current?.querySelector<HTMLElement>('[aria-invalid=true]')
    if (el) { el.focus(); setTrimite('Un câmp marcat cu roșu nu conține un număr valid.') }
    return !!el
  }
  const laClient = async () => {
    if (gresit()) return
    setTrimite('Se trimite…')
    if (!(await salveaza())) return setTrimite(null)
    const r = await actTrimite(o.id)
    setTrimite(r?.eroare ?? null)
  }
  const pdf = async () => {
    if (gresit()) return
    const w = window.open('', '_blank')
    if (await salveaza()) { if (w) w.location.href = `/oferte/${o.id}/pdf` } else w?.close()
  }

  const t = calculeazaOferta(corp, { discountBp: antet.discountBp, cotaTvaBp: o.cotaTvaBp, preturiCuTva: o.preturiCuTva })
  const redusa = reducereEfectivaBp(corp, antet.discountBp)
  const pesteLimita = limitaBp !== null && redusa > limitaBp
  const grupuri = [...new Set(corp.pachete.map((p) => p.alegere).filter(Boolean))]
  const poze = new Map(catalog.map((a) => [a.variantaId, a.imagine]))
  const stare = salvare.fel === 'eroare' ? <Problema>{salvare.mesaj}</Problema> : <span className="text-stins">{salvare.fel === 'lucreaza' ? 'Se salvează…' : 'Salvat'}</span>

  return (
    <div ref={foaie} className="foaie grid gap-x-14 gap-y-10 xl:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0">
        <p className="cifre text-stins">{act && <>Act adițional {act.nr} la lucrarea <Link href={`/lucrari/${act.lucrareId}`} className="legatura text-text">{act.lucrare}</Link>, </>}{o.numar}{o.versiune > 1 && `, versiunea ${o.versiune}`}{o.stare === 'aprobare' && ', așteaptă aprobarea reducerii'}</p>
        <label className="block"><span className="sr-only">Titlul lucrării</span>
          <textarea rows={1} className="mt-1 field-sizing-content w-full resize-none bg-transparent pb-[0.18em] text-[clamp(2rem,1.5rem+1.8vw,3rem)] leading-[1.08] font-medium tracking-[-0.02em] outline-none focus:underline focus:decoration-rosu focus:decoration-2 focus:underline-offset-8" value={antet.titlu} onChange={(e) => puneAntet({ titlu: e.target.value.replace(/\n/g, ' ') })} /></label>
        <div className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-[1fr_12rem]">
          <label><span className="eticheta">Adresa lucrării</span><input className="camp" value={antet.santier} onChange={(e) => puneAntet({ santier: e.target.value })} /></label>
          <label><span className="eticheta">Valabilă până la</span><input type="date" className="camp" value={antet.valabilaPana} onChange={(e) => { if (e.target.value) puneAntet({ valabilaPana: e.target.value }) }} /></label>
        </div>

        {corp.pachete.map((p, i) => {
          const total = totalPachet(p)
          return (
            <section key={p.id} aria-label={p.denumire} className={`mt-14 ${p.selectat ? '' : 'text-stins'}`}>
              <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
                <label className="min-w-48 flex-1"><span className="sr-only">Numele pachetului</span><input className="w-full border-b border-transparent bg-transparent pb-1 text-[1.5rem] font-medium outline-none hover:border-linie-tare focus:border-rosu" value={p.denumire} onChange={(e) => pachet(p.id, (x) => ({ ...x, denumire: e.target.value }))} /></label>
                <p className="pb-1 text-lg">{p.multiplicator > 1 && <span className="text-stins">{p.multiplicator} × {formatSuma(total.valoareBani)} = </span>}{formatBani(total.valoareBani * p.multiplicator, o.moneda)}</p>
              </div>
              {p.alegere && <label className="mt-1 mb-2 flex items-center gap-2.5 text-text"><input type="radio" className="bifa" name={`alegere-${p.alegere}`} checked={p.selectat} onChange={() => modifica((c) => aseazaAlegeri(c, p.id))} />{p.selectat ? `Varianta aleasă la „${p.alegere}”, intră în total` : `Variantă la „${p.alegere}”, nu intră în total`}</label>}
              <div className="mt-3"><AntetLinii />
                <ul className="border-t lg:border-t-0">{p.linii.map((l, j) => (
                  <RandLinie key={l.id} linie={l} nr={j + 1} costuri={costuri} imagine={l.variantaId ? poze.get(l.variantaId) : undefined}
                    schimba={(f, m) => linie(p.id, l.id, f, m)} alegeArticol={() => setTinta({ pachet: p.id, linie: l.id })} alegeMuchie={() => setTinta({ pachet: p.id, linie: l.id, muchie: true })}
                    duplica={() => pachet(p.id, (x) => ({ ...x, linii: x.linii.toSpliced(j + 1, 0, copiazaLinie(l)) }))} sterge={() => pachet(p.id, (x) => ({ ...x, linii: x.linii.filter((y) => y.id !== l.id) }), 'Linie ștearsă.')}
                    muta={(d) => pachet(p.id, (x) => ({ ...x, linii: muta(x.linii, j, d) }))} />
                ))}</ul>
              </div>
              <div className="flex flex-wrap items-baseline gap-x-7 gap-y-3 pt-4 text-text">
                <button type="button" className="buton buton-mic" onClick={() => setTinta({ pachet: p.id })}>Adaugă din catalog</button>
                <button type="button" className="legatura" onClick={() => pachet(p.id, (x) => ({ ...x, linii: [...x.linii, linieNoua()] }))}>Linie liberă</button>
                <details className="w-full sm:ml-auto sm:w-auto sm:open:w-full">
                  <summary className="sm:text-right"><span className="legatura">Opțiuni pachet</span></summary>
                  <div className="mt-4 grid gap-x-8 gap-y-4 bg-panou p-5 sm:grid-cols-[7rem_1fr]">
                    <label><span className="eticheta">De câte ori</span><CampNumar valoare={p.multiplicator} citeste={(x) => (/^[1-9]\d*$/.test(x.trim()) ? Number(x) : null)} scrie={String} max={1000} onValoare={(n) => pachet(p.id, (x) => ({ ...x, multiplicator: Math.max(1, n) }))} /></label>
                    <label><span className="eticheta">Variantă pentru</span><input className="camp" list="grupuri" value={p.alegere} placeholder="de exemplu, Blat" onChange={(e) => pachet(p.id, (x) => ({ ...x, alegere: e.target.value.trimStart().slice(0, 60) }))} /><span className="mt-1 block text-sm text-stins">Pachetele cu același nume aici sunt variante. Clientul alege una.</span></label>
                    <label className="flex items-center gap-2.5 sm:col-span-2"><input type="checkbox" className="bifa" checked={p.cumulat} onChange={(e) => pachet(p.id, (x) => ({ ...x, cumulat: e.target.checked }))} />Clientul vede doar totalul pachetului, fără prețul fiecărei linii</label>
                    <div className="flex flex-wrap gap-x-6 gap-y-2 sm:col-span-2">
                      <button type="button" className="legatura" onClick={() => modifica((c) => ({ pachete: c.pachete.toSpliced(i + 1, 0, { ...copiazaPachet(p), denumire: `${p.denumire} (copie)`.slice(0, 120), selectat: false }) }))}>Duplică pachetul</button>
                      <button type="button" className="legatura" onClick={() => modifica((c) => ({ pachete: muta(c.pachete, i, -1) }))}>Mută mai sus</button><button type="button" className="legatura" onClick={() => modifica((c) => ({ pachete: muta(c.pachete, i, 1) }))}>Mută mai jos</button>
                      <button type="button" className="legatura" onClick={() => modifica((c) => ({ pachete: c.pachete.filter((x) => x.id !== p.id) }), `Pachetul „${p.denumire}” a fost șters.`)}>Șterge pachetul</button>
                    </div>
                  </div>
                </details>
              </div>
            </section>
          )
        })}
        <datalist id="grupuri">{grupuri.map((g) => <option key={g} value={g} />)}</datalist>
        <div className={corp.pachete.length ? 'mt-14 border-t pt-5' : 'mt-14'}>
          {!corp.pachete.length && <p className="mb-5 max-w-prose text-stins">Oferta se face din pachete: blat, scară, montaj. Începe cu primul și adaugă în el materialul și piesele.</p>}
          <button type="button" className="buton" onClick={() => modifica((c) => ({ pachete: [...c.pachete, pachetNou(`Pachet ${c.pachete.length + 1}`)] }))}>{corp.pachete.length ? 'Adaugă pachet' : 'Adaugă primul pachet'}</button>
        </div>
        <label className="mt-14 block"><h2>{act ? 'Note pe actul adițional' : 'Note pe ofertă'}</h2><textarea className="camp mt-2 field-sizing-content min-h-28" value={antet.note} onChange={(e) => puneAntet({ note: e.target.value })} /></label>
      </div>

      <aside id="total" aria-label="Total" className="scroll-mt-24 xl:sticky xl:top-24 xl:self-start">
        <dl className="cifre grid grid-cols-[1fr_auto] gap-y-2 border-t border-linie-tare pt-4 [&>dd]:text-right [&>dt]:text-stins">
          <dt>Subtotal</dt><dd>{formatSuma(t.subtotalBani)}</dd>
          <dt className="self-center"><label htmlFor="discount">Discount, %</label></dt><dd className="flex items-baseline justify-end gap-3"><CampNumar id="discount" valoare={antet.discountBp} onValoare={(discountBp) => puneAntet({ discountBp })} max={10_000} className="!min-h-0 !w-14" />{t.discountBani > 0 && <span>-{formatSuma(t.discountBani)}</span>}</dd>
          <dt>Fără TVA</dt><dd>{formatSuma(t.faraTvaBani)}</dd>
          <dt>TVA {formatProcent(o.cotaTvaBp)}</dt><dd>{formatSuma(t.tvaBani)}</dd>
        </dl>
        {act && <p className="cifre mt-4 flex items-baseline justify-between border-t pt-3"><span className="text-stins">Față de comandă</span><span>{t.totalBani > act.inainteBani && '+'}{formatSuma(t.totalBani - act.inainteBani)}</span></p>}
        <p className="mt-4 border-t pt-3 text-stins">{act ? 'Totalul comenzii, cu TVA' : 'Total cu TVA'}</p>
        <p className="text-[2.25rem] leading-tight font-medium tracking-[-0.02em]">{formatSuma(t.totalBani)} <span className="text-lg font-normal tracking-normal text-stins">{o.moneda}</span></p>
        {costuri && t.faraTvaBani > 0 && <p className="mt-3">Marjă {formatBani(t.marjaBani, o.moneda)}{t.marjaBp !== null && `, ${Math.round(t.marjaBp / 100)}%`}{t.costLipsa && <span className="block text-sm text-stins">Unele linii nu au cost, marja reală e mai mică.</span>}</p>}
        {redusa > 0 && <p className="mt-3 text-stins">Față de prețurile din catalog, clientul primește {formatProcent(Math.round(redusa / 10) * 10)} reducere.</p>}
        {pesteLimita && <p className="mt-3 border-l-2 border-galben pl-3">Limita {act ? 'aici' : 'ta'} este {formatProcent(limitaBp!)}. {act ? 'Actul' : 'Oferta'} va merge întâi la aprobare.</p>}
        <div className="mt-6 grid gap-3">
          <button type="button" className="buton buton-rosu" onClick={laClient} disabled={trimite === 'Se trimite…'}>{o.stare === 'aprobare' ? 'Aprobă și trimite' : pesteLimita ? 'Cere aprobare' : 'Finalizează și fă linkul'}</button>
          <button type="button" className="buton" onClick={pdf}>Vezi PDF</button>
        </div>
        <div role="status" className="mt-4 min-h-6 text-[0.95rem]">{trimite ? (trimite === 'Se trimite…' ? trimite : <Problema>{trimite}</Problema>) : stare}
          {salvare.fel === 'eroare' && <button type="button" className="legatura ml-3" onClick={() => void salveaza()}>Încearcă din nou</button>}</div>
        <div className="mt-8 border-t pt-4">{act ? <Actiune actiune={actRenuntaLaAct.bind(null, o.id, act.lucrareId)} intreaba="Comanda rămâne cum a fost semnată.">Renunță la act</Actiune> : <Conditii o={o} clienti={clienti} salveaza={async () => (!gresit() && (await salveaza()) ? rev.current : null)} />}</div>
      </aside>

      <div className="sticky bottom-0 z-10 -mx-[clamp(1rem,3.4vw,3rem)] flex items-baseline justify-between gap-4 border-t border-linie-tare bg-fond px-[clamp(1rem,3.4vw,3rem)] py-3 xl:hidden"><span className="text-sm">{stare}</span><a href="#total" className="text-xl font-medium">{formatBani(t.totalBani, o.moneda)}</a></div>

      {anulare && <div role="status" className="fixed inset-x-4 bottom-18 z-20 xl:bottom-4 mx-auto flex max-w-md items-center justify-between gap-6 border border-linie-tare bg-panou px-5 py-3"><span>{anulare.mesaj}</span><button type="button" className="legatura" onClick={() => modifica(() => anulare.corp)}>Anulează</button></div>}
      {tinta && <AlegeArticol catalog={catalog} moneda={o.moneda} titlu={tinta.muchie ? 'Finisajul muchiei' : 'Din catalog'} doar={tinta.muchie ? (a) => a.unitate === 'ML' && a.fel !== 'material' : undefined} onAlege={alege} onInchide={() => setTinta(null)} />}
      <p className="sr-only"><Link href="/oferte">Înapoi la oferte</Link></p>
    </div>
  )
}
