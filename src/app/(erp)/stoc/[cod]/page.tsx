import type { Metadata } from 'next'
import Link from 'next/link'
import { actCorecteaza, actElibereaza, actMuta, actReadu, actRezerva, actScoate } from '@/actions/stoc'
import { sauNegasit } from '@/actions/baza'
import { Actiune } from '@/components/Actiune'
import { CampPoza } from '@/components/CampPoza'
import { Alege, Camp, Text } from '@/components/campuri'
import { Formular } from '@/components/Formular'
import { dimensiuni } from '@/components/Placa'
import { Semn, StareaPlacii } from '@/components/Stare'
import { adaugaZile, azi, formatMoment, formatZi } from '@/lib/data'
import { poate } from '@/lib/drepturi'
import { formatBani, formatCant, mmInCm, numara, scrieSutimi } from '@/lib/numere'
import { cereUtilizator } from '@/lib/sesiune'
import { mpSutimi, NUME_FEL, suprafataMm2, valoareBani } from '@/lib/stoc'
import { listaClienti } from '@/servicii/clienti'
import { fisaPlaca, listaDepozite, lucrariDeschise } from '@/servicii/stoc'
import { Taiere } from './Taiere'

export async function generateMetadata({ params }: { params: Promise<{ cod: string }> }): Promise<Metadata> {
  return { title: (await params).cod }
}

const Sectiune = ({ titlu, deschis, children }: { titlu: string; deschis?: boolean; children: React.ReactNode }) => (
  <details className="border-b" open={deschis}><summary className="flex items-center justify-between py-3.5 text-lg font-medium hover:bg-panou">{titlu}</summary><div className="pt-1 pb-7">{children}</div></details>
)

export default async function FisaPlaca({ params, searchParams }: { params: Promise<{ cod: string }>; searchParams: Promise<{ oferta?: string }> }) {
  const u = await cereUtilizator()
  const [{ cod }, { oferta }] = await Promise.all([params, searchParams])
  const p = await sauNegasit(fisaPlaca(u, decodeURIComponent(cod)))
  const gestiune = poate(u.rol, 'stoc'), taiere = poate(u.rol, 'taiere'), inStoc = p.stare === 'stoc', dale = p.fel === 'dale'
  const [lucrari, clienti, depozite] = await Promise.all([inStoc ? lucrariDeschise(u) : [], inStoc && p.libere > 0 ? listaClienti() : [], gestiune ? listaDepozite() : []])
  const mm2 = suprafataMm2(p)
  const rezervataPentru = p.rezervari.find((r) => r.ofertaId)?.ofertaId ?? ''
  const date: [string, React.ReactNode][] = [
    ['Dimensiuni', <>{dimensiuni(p)} cm</>],
    ['Suprafață', <>{formatCant(mpSutimi(mm2))} mp{dale && `, ${numara(p.bucati, 'bucată', 'bucăți')}`}</>],
    ['Loc', <>{p.depozit}{p.raft && `, ${p.raft}`}</>],
    ...(p.lot ? [['Bloc sau lot', p.lot] as [string, string]] : []),
    ...(p.defecte ? [['Defecte', p.defecte] as [string, string]] : []),
    ...(p.costMpBani !== null ? [['Cost', <>{formatBani(p.costMpBani, 'RON')}/mp, în total {formatBani(valoareBani(mm2, p.costMpBani), 'RON')}</>] as [string, React.ReactNode]] : []),
    ...(p.furnizor ? [['Furnizor', <><Link href={`/achizitii/furnizori/${p.furnizor.id}`} className="legatura">{p.furnizor.nume}</Link>{p.consignatie && ', în consignație'}</>] as [string, React.ReactNode]] : p.consignatie ? [['Proprietate', 'în consignație'] as [string, string]] : []),
    ...(p.receptie ? [['Recepție', <><Link href={`/achizitii/${p.receptie.comandaId}`} className="legatura">{p.receptie.numar}</Link>, {formatZi(p.receptie.data)}</>] as [string, React.ReactNode]] : []),
    ...(p.parinte ? [['Tăiată din', <Link key="p" href={`/stoc/${p.parinte}`} className="legatura">{p.parinte}</Link>] as [string, React.ReactNode]] : []),
  ]
  const alegeLucrare = (gol: string) => <><option value="">{gol}</option>{lucrari.map((l) => <option key={l.id} value={l.id}>{l.titlu}, {l.client}</option>)}</>
  const campuriLoc = (
    <div className="grid grid-cols-2 gap-x-6"><Alege eticheta="Depozit" name="depozitId" defaultValue={p.depozitId}>{depozite.map((d) => <option key={d.id} value={d.id}>{d.nume}</option>)}</Alege><Camp eticheta="Raft sau loc" name="raft" defaultValue={p.raft} /></div>
  )
  return (
    <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[auto_1fr]">
      <div className="min-w-0">
        <p className="text-stins">{NUME_FEL[p.fel]}</p>
        <h1 className="mt-1">{p.cod}</h1>
        <p className="mt-2 text-lg">{gestiune || poate(u.rol, 'vanzari') ? <Link href={`/catalog/${p.produsId}`} className="hover:underline">{p.nume}</Link> : p.nume}</p>
        {/* Cota de sus și cea din dreapta, ca pe o schiță de atelier. */}
        <div className="mt-8 grid w-full max-w-2xl grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2">
          <span className="flex items-center gap-3 text-[0.95rem] text-stins before:h-px before:flex-1 before:bg-linie-tare after:h-px after:flex-1 after:bg-linie-tare">{mmInCm(p.lungimeMm)} cm</span><span />
          <div role="img" aria-label={`${NUME_FEL[p.fel]} ${p.nume}`} className={`piatra ${inStoc ? '' : 'opacity-35'}`} style={{ aspectRatio: `${p.lungimeMm} / ${p.latimeMm}`, maxHeight: '60vh', backgroundImage: p.imagine || p.imagineProdus ? `url(${p.imagine || p.imagineProdus})` : undefined }} />
          <span className="flex items-center gap-3 text-[0.95rem] text-stins [writing-mode:vertical-rl] before:w-px before:flex-1 before:bg-linie-tare after:w-px after:flex-1 after:bg-linie-tare">{mmInCm(p.latimeMm)} cm</span>
        </div>
        {!p.imagine && p.imagineProdus && <p className="mt-2 text-sm text-stins">Poza este a pietrei din catalog, nu a acestei bucăți.</p>}
      </div>

      <aside aria-label="Ce poți face" className="border-t border-linie-tare pt-4 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
        <p className="text-xl font-medium">{!inStoc ? <StareaPlacii stare={p.stare} /> : p.libere === 0 ? <Semn fel="rosu">Rezervată</Semn> : <Semn fel="verde">{dale && p.rezervari.length ? `${numara(p.libere, 'bucată liberă', 'bucăți libere')}` : 'Liberă'}</Semn>}</p>
        {p.rezervari.map((r) => (
          <div key={r.id} className="mt-4 border-t pt-3">
            <p>{r.ofertaId && poate(u.rol, 'vanzari') && (r.utilizatorId === u.id || poate(u.rol, 'toate_ofertele')) ? <Link href={`/oferte/${r.ofertaId}`} className="legatura">{r.oferta}</Link> : r.oferta ?? r.client}{dale && `, ${r.bucati} buc`}</p>
            <p className="text-stins">{r.oferta && `${r.client}. `}{r.fixa ? 'Ofertă acceptată, rămâne până la tăiere.' : `Până la ${formatZi(r.panaLa)}, pusă de ${r.cine}.`}</p>
            {(r.utilizatorId === u.id || poate(u.rol, 'toate_ofertele')) && <div className="mt-3"><Actiune mic actiune={actElibereaza.bind(null, r.id)}>Eliberează</Actiune></div>}
          </div>
        ))}
        {!inStoc && gestiune && p.resturi.length === 0 && <div className="mt-5"><Actiune actiune={actReadu.bind(null, p.cod)} intreaba={`${p.cod} se întoarce în stoc, la ${p.depozit}. O faci doar dacă ieșirea a fost o greșeală.`}>Adu înapoi în stoc</Actiune></div>}
        {inStoc && (
          <div className="mt-6 border-t">
            {p.libere > 0 && poate(u.rol, 'vanzari') && (
              <Sectiune titlu="Rezervă" deschis={!!oferta || !taiere}>
                <Formular actiune={actRezerva.bind(null, p.cod)} buton="Rezervă" confirmare="Rezervată" goleste>
                  <div className="grid gap-5">
                    <Alege eticheta="Pentru" name="pentru" defaultValue={oferta ? `oferta:${oferta}` : ''} required>
                      <option value="">Alege oferta sau clientul</option>
                      <optgroup label="Oferte">{lucrari.map((l) => <option key={l.id} value={`oferta:${l.id}`}>{l.titlu}, {l.client}</option>)}</optgroup>
                      <optgroup label="Clienți">{clienti.map((c) => <option key={c.id} value={`client:${c.id}`}>{c.nume}</option>)}</optgroup>
                    </Alege>
                    <div className="grid grid-cols-2 gap-x-6"><Camp eticheta="Până la" name="panaLa" type="date" min={azi()} defaultValue={adaugaZile(azi(), 7)} required />{dale && <Camp eticheta="Bucăți" name="bucati" inputMode="numeric" defaultValue={p.libere} required />}</div>
                  </div>
                </Formular>
              </Sectiune>
            )}
            {taiere && <>
              {!dale && <Sectiune titlu="Taie" deschis={!gestiune}><Taiere cod={p.cod} placa={{ lungimeMm: p.lungimeMm, latimeMm: p.latimeMm }} raft={p.raft} lucrare={rezervataPentru} lucrari={lucrari.map((l) => ({ id: l.id, nume: `${l.titlu}, ${l.client}` }))} /></Sectiune>}
              {gestiune && <Sectiune titlu="Mută"><Formular actiune={actMuta.bind(null, p.cod)} buton="Mută" confirmare="Mutată" secundar>{campuriLoc}</Formular></Sectiune>}
              <Sectiune titlu="Scoate din stoc">
                <Formular actiune={actScoate.bind(null, p.cod)} buton="Scoate din stoc" confirmare="Scoasă" secundar>
                  <div className="grid gap-5">
                    <div className="grid grid-cols-2 gap-x-6"><Alege eticheta="De ce" name="fel" defaultValue="consum"><option value="consum">Folosită la o lucrare</option>{gestiune && <><option value="rebut">Spartă sau rebut</option><option value="retur">Retur la furnizor</option></>}</Alege>{dale && <Camp eticheta={`Bucăți, din ${p.bucati}`} name="bucati" inputMode="numeric" required />}</div>
                    <Alege eticheta="Lucrarea" name="ofertaId" defaultValue={rezervataPentru}>{alegeLucrare('Fără lucrare')}</Alege>
                    <Camp eticheta="Ce s-a întâmplat" name="motiv" ajutor={gestiune ? 'Obligatoriu la rebut și retur' : undefined} />
                  </div>
                </Formular>
              </Sectiune>
              {gestiune && <Sectiune titlu="Corectează datele">
                <Formular actiune={actCorecteaza.bind(null, p.cod)} buton="Salvează" secundar>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-5">
                    <Camp eticheta="Lungime, cm" name="lungime" inputMode="decimal" defaultValue={mmInCm(p.lungimeMm)} required /><Camp eticheta="Lățime, cm" name="latime" inputMode="decimal" defaultValue={mmInCm(p.latimeMm)} required />
                    {dale && <Camp eticheta="Bucăți" name="bucati" inputMode="numeric" defaultValue={p.bucati} required />}
                    <Camp eticheta="Bloc sau lot" name="lot" defaultValue={p.lot} />
                    {poate(u.rol, 'costuri') && <Camp eticheta="Cost, lei/mp" name="cost" inputMode="decimal" defaultValue={p.costMpBani === null ? '' : scrieSutimi(p.costMpBani)} />}
                    <Text eticheta="Defecte" name="defecte" rows={2} defaultValue={p.defecte} className="col-span-2" />
                    <div className="col-span-2"><CampPoza eticheta="Poza bucății" name="poza" ajutor="fotografiaz-o în curte" /></div>
                  </div>
                </Formular>
              </Sectiune>}
            </>}
          </div>
        )}
        {gestiune && inStoc && <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2"><a href={`/stoc/etichete?coduri=${p.cod}`} target="_blank" className="legatura">Tipărește eticheta</a><Link href="/stoc/scaneaza" className="legatura">Scanează alta</Link></p>}
      </aside>

      <div className="min-w-0">
        <dl className="border-t">{date.map(([k, v]) => <div key={k} className="grid grid-cols-[8rem_1fr] gap-4 border-b py-3"><dt className="text-stins">{k}</dt><dd>{v}</dd></div>)}</dl>
        {p.resturi.length > 0 && <section className="mt-12"><h2>Resturi din ea</h2><ul className="mt-3 border-t">{p.resturi.map((r) => <li key={r.cod} className="flex justify-between border-b py-3"><Link href={`/stoc/${r.cod}`} className="font-medium hover:underline">{r.cod}</Link><span>{dimensiuni(r)}</span><StareaPlacii stare={r.stare} /></li>)}</ul></section>}
        <section className="mt-12"><h2>Istoric</h2><ol className="mt-3 border-t">{p.istoric.map((i) => <li key={i.cheie} className="border-b py-2.5">{i.text}<span className="block text-sm text-stins">{i.cine ?? 'automat'}, {formatMoment(i.la)}</span></li>)}</ol></section>
      </div>
    </div>
  )
}
