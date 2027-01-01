'use client'
import { CampNumar } from '@/components/CampNumar'
import { formatCant, formatProcent, formatSuma, mmInCm, parseMm, rotunjesteImpartire } from '@/lib/numere'
import { calculeazaLinie, mlMuchii } from '@/lib/oferta/calcul'
import { piesaNoua, UNITATI, type Latura, type Linie, type Piesa, type Unitate } from '@/lib/oferta/tipuri'
import { SchitaPiesa } from './SchitaPiesa'

type Props = {
  linie: Linie; costuri: boolean; imagine?: string; nr: number
  schimba: (f: (l: Linie) => Linie, anulare?: string) => void
  alegeArticol: () => void; alegeMuchie: () => void
  duplica: () => void; sterge: () => void; muta: (d: -1 | 1) => void
}
const COLOANE = 'lg:grid-cols-[minmax(13rem,1fr)_5.5rem_4rem_6.5rem_4rem_7.5rem]'
export const AntetLinii = () => (
  <div aria-hidden className={`hidden gap-x-4 border-b border-linie-tare pb-2 text-sm text-stins lg:grid ${COLOANE}`}>
    <span>Descriere</span><span className="text-right">Cantitate</span><span>UM</span><span className="text-right">Preț</span><span className="text-right">Red. %</span><span className="text-right">Valoare</span>
  </div>
)
/** Coloanele pieselor au numele scris o singură dată pe ecran lat. */
const E = ({ children, sus, dr }: { children: string; sus: boolean; dr?: boolean }) => <span className={`eticheta text-sm ${dr ? 'text-right' : ''} ${sus ? 'md:sr-only' : ''}`}>{children}</span>
const M = ({ children, dr }: { children: string; dr?: boolean }) => <span className={`eticheta lg:sr-only ${dr ? 'text-right' : ''}`}>{children}</span>

export function RandLinie({ linie: l, costuri, imagine, nr, schimba, alegeArticol, alegeMuchie, duplica, sterge, muta }: Props) {
  const c = calculeazaLinie(l)
  const ml = l.fel === 'piese' ? mlMuchii(l) : 0
  const pune = (x: Partial<Linie>) => schimba((v) => ({ ...v, ...x }))
  const piesa = (id: string, f: (p: Piesa) => Piesa) => schimba((v) => ({ ...v, piese: v.piese.map((p) => (p.id === id ? f(p) : p)) }))
  const marcheaza = (id: string, lat: Latura) => piesa(id, (p) => ({ ...p, muchii: { ...p.muchii, [lat]: !p.muchii[lat] } }))
  const marja = c.costBani === null || c.valoareBani <= 0 ? null : rotunjesteImpartire(c.valoareBani - c.costBani, 1000, c.valoareBani) * 10
  const nume = l.descriere || `linia ${nr}`
  return (
    <li className="border-b py-3">
      <div className={`grid grid-cols-6 items-start gap-x-4 gap-y-2 ${COLOANE}`}>
        <label className="col-span-6 lg:col-span-1"><M>Descriere</M><textarea rows={1} className="camp field-sizing-content min-h-10 resize-none !py-2" value={l.descriere} placeholder="Ce se face sau ce se livrează" onChange={(e) => pune({ descriere: e.target.value })} /></label>
        {l.fel === 'piese'
          ? <div className="col-span-2 lg:col-span-1"><M dr>Cantitate</M><output className="cifre block py-2 text-right">{formatCant(c.cant)}</output></div>
          : <label className="col-span-2 lg:col-span-1"><M dr>Cantitate</M><CampNumar valoare={l.cant} onValoare={(cant) => pune({ cant })} max={100_000_000} /></label>}
        <label className="col-span-2 lg:col-span-1"><M>Unitate</M><select className="camp" value={l.unitate} onChange={(e) => pune({ unitate: e.target.value as Unitate })}>{UNITATI.map((u) => <option key={u} value={u}>{u.toLowerCase()}</option>)}</select></label>
        <label className="col-span-2 lg:col-span-1"><M dr>Preț</M><CampNumar valoare={l.pretBani} onValoare={(pretBani) => pune({ pretBani })} /></label>
        <label className="col-span-2 lg:col-span-1"><M dr>Reducere %</M><CampNumar valoare={l.reducereBp} onValoare={(reducereBp) => pune({ reducereBp })} max={10_000} /></label>
        <div className="col-span-4 lg:col-span-1"><M dr>Valoare</M><output className="cifre block py-2 text-right font-medium">{formatSuma(c.valoareBani)}</output></div>
      </div>

      <div className="mt-1 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm text-stins">
        {l.variantaId && l.pretListaBani === null && <span>fără preț în catalog</span>}
        {l.pretListaBani !== null && l.pretBani !== l.pretListaBani && <span className="cifre">în catalog {formatSuma(l.pretListaBani)} <button type="button" className="legatura ml-1 text-text" onClick={() => pune({ pretBani: l.pretListaBani! })}>revino</button></span>}
        {costuri && (l.variantaId
          ? <span className="cifre">{l.costBani === null ? 'fără cost în catalog' : `cost ${formatSuma(l.costBani)}${marja === null ? '' : `, marjă ${formatProcent(marja)}`}`}</span>
          : <label className="flex items-baseline gap-2">cost <CampNumar valoare={l.costBani ?? 0} onValoare={(n) => pune({ costBani: n || null })} className="!min-h-0 !w-20 !py-0 text-sm" /></label>)}
        <details className="group relative ml-auto">
          <summary className="text-text"><span className="legatura">Opțiuni</span><span className="sr-only"> pentru {nume}</span></summary>
          <div className="absolute right-0 z-10 mt-2 grid w-60 border border-linie-tare bg-panou text-base text-text [&>button]:border-b [&>button]:px-4 [&>button]:py-2.5 [&>button]:text-left [&>button:hover]:bg-ridicat [&>button:last-child]:border-0"
            onClick={(e) => e.currentTarget.parentElement?.removeAttribute('open')}>
            <button type="button" onClick={alegeArticol}>{l.variantaId ? 'Alege alt material' : 'Leagă de catalog'}</button>
            {l.unitate !== 'ORA' && <button type="button" onClick={() => schimba((v) => v.fel === 'piese' ? { ...v, fel: 'simpla', cant: c.cant } : { ...v, fel: 'piese', piese: v.piese.length ? v.piese : [piesaNoua()] })}>{l.fel === 'piese' ? 'Scrie cantitatea direct' : 'Calculează din piese'}</button>}
            <button type="button" onClick={duplica}>Duplică</button><button type="button" onClick={() => muta(-1)}>Mută mai sus</button><button type="button" onClick={() => muta(1)}>Mută mai jos</button><button type="button" onClick={sterge}>Șterge linia</button>
          </div>
        </details>
      </div>

      {l.fel === 'piese' && (
        <div className="mt-3 border-l border-linie-tare pl-4">
          <ul>{l.piese.map((p, i) => (
            <li key={p.id} className="grid grid-cols-[7.75rem_1fr_auto] items-center gap-x-4 border-b pb-3 last:border-0 sm:pb-0 md:grid-cols-[7.75rem_minmax(8rem,1fr)_4.75rem_4.75rem_3.25rem_auto]">
              <SchitaPiesa piesa={p} imagine={imagine} onLatura={(lat) => marcheaza(p.id, lat)} />
                <label><E sus={i > 0}>Piesă</E><input className="camp" value={p.denumire} placeholder={`Piesa ${i + 1}`} onChange={(e) => piesa(p.id, (x) => ({ ...x, denumire: e.target.value }))} /></label>
                <div className="order-4 col-span-3 grid grid-cols-3 gap-x-4 md:order-none md:contents"><label><E sus={i > 0} dr>Lung. cm</E><CampNumar valoare={p.lungimeMm} citeste={parseMm} scrie={mmInCm} max={100_000} onValoare={(n) => piesa(p.id, (x) => ({ ...x, lungimeMm: n }))} /></label>
                <label><E sus={i > 0} dr>Lăț. cm</E><CampNumar valoare={p.latimeMm} citeste={parseMm} scrie={mmInCm} max={100_000} onValoare={(n) => piesa(p.id, (x) => ({ ...x, latimeMm: n }))} /></label>
                <label><E sus={i > 0} dr>Buc.</E><CampNumar valoare={p.bucati} citeste={(t) => (/^\d+$/.test(t.trim()) ? Number(t) : null)} scrie={String} max={10_000} onValoare={(n) => piesa(p.id, (x) => ({ ...x, bucati: n }))} /></label></div>
              <button type="button" className="order-3 py-2 text-sm text-stins hover:text-text md:order-none" onClick={() => schimba((v) => ({ ...v, piese: v.piese.filter((x) => x.id !== p.id) }), 'Piesă ștearsă.')}>Scoate<span className="sr-only"> piesa {p.denumire || i + 1}</span></button>
            </li>
          ))}</ul>
          <div className="flex flex-wrap items-center gap-x-8 gap-y-2 pt-3 pb-1 text-[0.95rem]">
            <button type="button" className="legatura" onClick={() => schimba((v) => ({ ...v, piese: [...v.piese, piesaNoua()] }))}>Adaugă piesă</button>
            {l.unitate !== 'BUC' && <label className="flex items-baseline gap-2"><span className="text-stins">Pierdere la tăiere, %</span><CampNumar valoare={l.pierdereBp} onValoare={(pierdereBp) => pune({ pierdereBp })} max={10_000} className="!w-14" /></label>}
            {ml === 0 && !l.muchie && <span className="text-sm text-stins">Apasă pe o latură din schiță ca să o marchezi finisată.</span>}
          </div>
          {(ml > 0 || l.muchie) && (
            <div className={`mt-2 grid grid-cols-6 items-baseline gap-x-4 border-t pt-2 lg:grid-cols-[minmax(11rem,1fr)_5.5rem_4rem_6.5rem_4rem_7.5rem]`}>
              <span className="col-span-6 flex flex-wrap items-baseline gap-x-3 lg:col-span-1">
                <span aria-hidden className="h-1 w-5 self-center bg-rosu" />{l.muchie ? l.muchie.descriere : 'Muchii marcate, fără finisaj ales'}
                <button type="button" className="legatura text-sm" onClick={alegeMuchie}>{l.muchie ? 'schimbă' : 'Alege finisajul'}</button>
                {l.muchie && <button type="button" className="legatura text-sm" onClick={() => schimba((v) => ({ ...v, muchie: null }), 'Finisajul muchiei a fost scos.')}>scoate</button>}
              </span>
              <span className="cifre col-span-2 text-right lg:col-span-1">{formatCant(ml)}</span><span className="text-stins">ml</span>
              {l.muchie && <><label className="col-span-2 lg:col-span-1"><span className="sr-only">Preț muchie</span><CampNumar valoare={l.muchie.pretBani} onValoare={(pretBani) => schimba((v) => ({ ...v, muchie: v.muchie && { ...v.muchie, pretBani } }))} /></label>
                <span className="cifre text-right lg:col-start-6">{formatSuma(c.valoareMuchieBani)}</span></>}
            </div>
          )}
        </div>
      )}
    </li>
  )
}
