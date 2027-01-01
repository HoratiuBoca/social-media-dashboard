import type { Metadata } from 'next'
import Link from 'next/link'
import { actElibereaza, actRezervaRapid } from '@/actions/stoc'
import { sauNegasit } from '@/actions/baza'
import { Actiune } from '@/components/Actiune'
import { Alege, Camp } from '@/components/campuri'
import { dimensiuni, Placa } from '@/components/Placa'
import { Semn } from '@/components/Stare'
import { formatZi } from '@/lib/data'
import { poate } from '@/lib/drepturi'
import { formatBani, formatCant, numara, parseMm } from '@/lib/numere'
import { cereUtilizator } from '@/lib/sesiune'
import { FELURI_PLACA, mpSutimi, suprafataMm2, valoareBani, type FelPlaca } from '@/lib/stoc'
import { lucrareaOfertei } from '@/servicii/lucrari'
import { incarcaOferta } from '@/servicii/oferte'
import { inDrum, listaDepozite, listaStoc, piatraOfertei, type RandStoc } from '@/servicii/stoc'

export const metadata: Metadata = { title: 'Stoc' }
type Cautare = { q?: string; depozit?: string; fel?: string; l?: string; w?: string; doar?: string; coduri?: string; oferta?: string; piatra?: string }
const mp = (lista: RandStoc[], cate: (p: RandStoc) => number = (p) => p.bucati) => mpSutimi(lista.reduce((a, p) => a + suprafataMm2({ ...p, bucati: cate(p) }), 0))

export default async function Stoc({ searchParams }: { searchParams: Promise<Cautare> }) {
  const u = await cereUtilizator()
  const s = await searchParams
  const coduri = s.coduri?.split(',').filter(Boolean).slice(0, 200)
  const oferta = s.oferta ? await sauNegasit(incarcaOferta(u, s.oferta)) : null
  const lucrare = oferta ? await lucrareaOfertei(oferta) : null
  const nevoie = oferta ? await piatraOfertei({ id: oferta.id, corp: lucrare?.corp ?? oferta.corp }) : []
  const [lista, depozite, drum] = await Promise.all([
    listaStoc(u, {
      cauta: s.q, depozit: s.depozit, fel: FELURI_PLACA.includes(s.fel as FelPlaca) ? (s.fel as FelPlaca) : undefined, lungimeMm: parseMm(s.l ?? '') ?? undefined, latimeMm: parseMm(s.w ?? '') ?? undefined,
      doar: s.doar === 'libere' || s.doar === 'rezervate' ? s.doar : undefined, coduri, variante: oferta ? nevoie.map((n) => n.variantaId) : s.piatra ? [s.piatra] : undefined,
    }),
    listaDepozite(true), inDrum(),
  ])
  const gestiune = poate(u.rol, 'stoc')
  const grupuri = [...Map.groupBy(lista, (p) => p.variantaId)]
  const cautat = !!(s.piatra || s.q || s.depozit || s.fel || s.l || s.w || s.doar)
  const nr = (f: FelPlaca) => lista.filter((p) => p.fel === f)
  const cate = [nr('placa').length && numara(nr('placa').length, 'placă', 'plăci'), nr('rest').length && numara(nr('rest').length, 'rest', 'resturi'), nr('dale').length && numara(nr('dale').length, 'palet de dale', 'paleți de dale')].filter(Boolean).join(', ')
  const rezervati = mp(lista, (p) => p.bucati - p.libere)
  const valoare = poate(u.rol, 'costuri') ? lista.reduce((a, p) => a + (p.costMpBani === null || p.consignatie ? 0 : valoareBani(suprafataMm2(p), p.costMpBani)), 0) : null
  const etichete = `/stoc/etichete?coduri=${lista.slice(0, 200).map((p) => p.cod).join(',')}`

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h1>{oferta ? 'Alege piatra' : coduri ? 'Adăugate în stoc' : 'Stoc'}</h1>
        {!oferta && <div className="flex flex-wrap gap-3">
          <Link href="/stoc/scaneaza" className="buton">Scanează</Link>
          {gestiune && <><Link href="/stoc/inventar" className="buton">Inventar</Link><Link href="/stoc/adauga" className="buton buton-rosu">Adaugă în stoc</Link></>}
        </div>}
      </div>
      {oferta && <p className="mt-3 max-w-3xl text-stins">Pentru <Link href={lucrare ? `/lucrari/${lucrare.id}` : `/oferte/${oferta.id}`} className="legatura text-text">{oferta.titlu}</Link>. {lucrare ? 'Ce rezervi rămâne deoparte până la tăiere.' : `Ce rezervi rămâne deoparte până la ${formatZi(oferta.valabilaPana)}, iar dacă oferta e acceptată, până la tăiere.`}</p>}
      {coduri && <p className="mt-3 flex flex-wrap items-baseline gap-x-6 gap-y-2"><Link href="/stoc" className="legatura">Vezi tot stocul</Link>{gestiune && <Link href="/stoc/adauga" className="legatura">Adaugă altele</Link>}</p>}

      {!oferta && !coduri && (
        <form role="search" className="mt-10 grid grid-cols-2 items-end gap-x-6 gap-y-5 md:grid-cols-4 xl:grid-cols-[2fr_1fr_1fr_5rem_5rem_1fr_auto]">
          <Camp eticheta="Piatră, cod, raft sau client" name="q" type="search" defaultValue={s.q} className="col-span-2 md:col-span-1" />
          <Alege eticheta="Depozit" name="depozit" defaultValue={s.depozit}><option value="">Toate</option>{depozite.map((d) => <option key={d.id} value={d.id}>{d.nume}</option>)}</Alege>
          <Alege eticheta="Ce cauți" name="fel" defaultValue={s.fel}><option value="">Orice</option><option value="placa">Plăci</option><option value="rest">Resturi</option><option value="dale">Dale</option></Alege>
          <Camp eticheta="Cel puțin, cm" name="l" inputMode="decimal" placeholder="lungime" defaultValue={s.l} /><Camp eticheta="pe" name="w" inputMode="decimal" placeholder="lățime" defaultValue={s.w} />
          <Alege eticheta="Arată" name="doar" defaultValue={s.doar}><option value="">Tot</option><option value="libere">Doar libere</option><option value="rezervate">Doar rezervate</option></Alege>
          <div className="flex items-center gap-5"><button className="buton">Caută</button>{cautat && <Link href="/stoc" className="legatura">Șterge</Link>}</div>
        </form>
      )}

      {lista.length > 0 && !oferta && (
        <p className="mt-10 max-w-4xl text-lg">
          {cate}: {formatCant(mp(lista))} mp{rezervati > 0 && `, din care ${formatCant(rezervati)} mp rezervați`}.{valoare ? ` Valoare la cost: ${formatBani(valoare, 'RON')}.` : ''}
          {gestiune && <span className="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-base"><a href={etichete} target="_blank" className="legatura">Etichete pe rolă</a><a href={`${etichete}&coala=a4`} target="_blank" className="legatura">Etichete pe A4</a>{!coduri && <a href="/stoc/csv" className="legatura">Metri pătrați pe articol, pentru Saga</a>}</span>}
        </p>
      )}
      {lista.length === 0 && !oferta && <p className="mt-12 text-lg text-stins">{cautat ? 'Nimic în stoc pentru ce ai căutat.' : gestiune ? 'Stocul este gol. Adaugă prima placă sau recepționează o comandă.' : 'Stocul este gol.'}</p>}

      <div className="mt-12 grid gap-14 [--mm:0.046px] sm:[--mm:0.058px] xl:[--mm:0.07px]">
        {(oferta ? nevoie.map((n) => [n.variantaId, lista.filter((p) => p.variantaId === n.variantaId)] as const) : grupuri).map(([varianta, placi]) => {
          const n = nevoie.find((x) => x.variantaId === varianta)
          const liberi = mp(placi, (p) => p.libere)
          const vin = drum.get(varianta) ?? []
          // Cea mai înaltă placă din grup dă înălțimea rândului, ca toate să stea pe aceeași linie.
          const inaltime = Math.max(0, ...placi.map((p) => p.latimeMm))
          return (
            <section key={varianta}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
                <h2>{placi[0] ? <Link href={`/catalog/${placi[0].produsId}`} className="hover:underline">{placi[0].nume}</Link> : n?.nume}</h2>
                <p className="text-stins">{n && <span className="text-text">Îți trebuie {formatCant(n.necesar)} mp{n.rezervat > 0 && `, ai rezervat ${formatCant(n.rezervat)} mp`}. </span>}{liberi ? `${formatCant(liberi)} mp liberi` : 'Nimic liber'}{vin.map((d, i) => <span key={i}>, {formatCant(d.mp)} mp {d.sosireLa ? `sosesc ${formatZi(d.sosireLa)}` : 'pe drum'}</span>)}</p>
              </div>
              {placi.length === 0 ? <p className="mt-4 border-t pt-4 text-stins">Nu avem piatra aceasta în stoc.</p> : (
                <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-9">
                  {placi.map((p) => {
                    const r = p.rezervari[0]
                    const aici = oferta && p.rezervari.find((x) => x.ofertaId === oferta.id)
                    return (
                      <li key={p.id} className="flex max-w-full min-w-[6.75rem] flex-col">
                        <Link href={`/stoc/${p.cod}`} className="group block">
                          <span className="flex items-end border-b border-linie-tare group-hover:border-rosu" style={{ minHeight: `calc(${inaltime} * var(--mm) + 1px)` }}><Placa p={p} sters={p.libere === 0} /></span>
                          <span className="mt-2 block font-medium group-hover:underline">{p.cod}{p.fel === 'dale' && <span className="font-normal">, {numara(p.bucati, 'bucată', 'bucăți')}</span>}</span>
                        </Link>
                        <span className="text-[0.95rem] text-stins">{dimensiuni(p)}<br />{p.depozit}{p.raft && `, ${p.raft}`}</span>
                        {p.defecte && <span className="max-w-44 text-[0.95rem]"><Semn fel="galben"><span className="whitespace-normal">{p.defecte}</span></Semn></span>}
                        {r && !oferta && <span className="max-w-44 text-[0.95rem]"><Semn fel="rosu"><span className="whitespace-normal">{p.fel === 'dale' && `${p.bucati - p.libere} buc, `}{r.client}{!r.fixa && `, ${formatZi(r.panaLa).slice(0, 5)}`}</span></Semn></span>}
                        {oferta && <span className="mt-3 block">{aici ? <Actiune mic actiune={actElibereaza.bind(null, aici.id)}>Renunță</Actiune> : p.libere === 0 ? <span className="text-[0.95rem]"><Semn fel="rosu">{r?.client}</Semn></span> : p.fel === 'dale' ? <Link href={`/stoc/${p.cod}?oferta=${oferta.id}`} className="buton buton-mic">Rezervă</Link> : <Actiune mic actiune={actRezervaRapid.bind(null, p.cod, oferta.id, oferta.valabilaPana)}>Rezervă</Actiune>}</span>}
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          )
        })}
      </div>
      {oferta && nevoie.length === 0 && <p className="mt-10 text-lg text-stins">Oferta nu are încă nicio piatră din catalog, la metru pătrat.</p>}
    </>
  )
}
