import { and, asc, desc, eq, inArray, isNull, sql as q } from 'drizzle-orm'
import { db, depozite, inventare, inventareBucati, miscari, placi, produse, utilizatori, variante, type Db, type RezultatInventar } from '@/db'
import { codDinText } from '@/lib/stoc'
import { cere, Eroare, esteUuid, negasit, noteaza, numeVarianta, type Utilizator } from './comun'
import { corecteazaBucati, mutaIn, scoate, type Placa } from './stoc'

export async function listaInventare() {
  const r = await db.select({ id: inventare.id, depozit: depozite.nume, pornitLa: inventare.pornitLa, inchisLa: inventare.inchisLa, rezultat: inventare.rezultat, cine: utilizatori.nume, gasite: q<number>`(select count(*)::int from inventare_bucati b where b.inventar_id = ${inventare.id})` })
    .from(inventare).innerJoin(depozite, eq(depozite.id, inventare.depozitId)).innerJoin(utilizatori, eq(utilizatori.id, inventare.pornitDe)).orderBy(desc(inventare.pornitLa)).limit(50)
  return r
}

export async function pornesteInventar(u: Utilizator, depozitId: string): Promise<string> {
  cere(u, 'stoc')
  return db.transaction(async (tx) => {
    const [dep] = esteUuid(depozitId) ? await tx.select().from(depozite).where(and(eq(depozite.id, depozitId), eq(depozite.activ, true))).for('update') : []
    if (!dep) throw new Eroare('Alege depozitul.')
    const [deschis] = await tx.select({ id: inventare.id }).from(inventare).where(and(eq(inventare.depozitId, dep.id), isNull(inventare.inchisLa)))
    if (deschis) return deschis.id
    const [i] = await tx.insert(inventare).values({ depozitId: dep.id, pornitDe: u.id }).returning({ id: inventare.id })
    await noteaza(tx, u, 'inventar', i!.id, `A pornit inventarul la ${dep.nume}.`)
    return i!.id
  })
}

async function gaseste(d: Db, id: string, blocheaza = false) {
  if (!esteUuid(id)) throw negasit('Inventarul nu există.')
  const s = d.select().from(inventare).where(eq(inventare.id, id))
  const [i] = await (blocheaza ? s.for('update') : s)
  if (!i) throw negasit('Inventarul nu există.')
  return i
}
const date = { p: placi, produs: produse.nume, imagineProdus: produse.imagine, grosimeMm: variante.grosimeMm, finisaj: variante.finisaj }
const cuNume = (r: { p: Placa; produs: string; imagineProdus: string; grosimeMm: number | null; finisaj: string }) => ({
  cod: r.p.cod, fel: r.p.fel, nume: numeVarianta(r.produs, r), lungimeMm: r.p.lungimeMm, latimeMm: r.p.latimeMm, raft: r.p.raft, bucati: r.p.bucati, imagine: r.p.imagine || r.imagineProdus,
})

export type Scanata = ReturnType<typeof cuNume> & { numarate: number; nota: 'noua' | 'repetata' | 'alt_depozit' | 'iesita'; depozit: string }
/** O bucată găsită. La dale se trimite și câte s-au numărat; fără număr, se ia cel din evidență. */
export async function gasita(u: Utilizator, id: string, textCod: string, alte: { bucati?: number; raft?: string } = {}): Promise<Scanata> {
  cere(u, 'stoc')
  const cod = codDinText(textCod)
  if (!cod) throw new Eroare('Eticheta nu este una de-a noastră.')
  return db.transaction(async (tx) => {
    const inv = await gaseste(tx, id, true)
    if (inv.inchisLa) throw new Eroare('Inventarul a fost închis.')
    const [r] = await tx.select({ ...date, depozit: depozite.nume }).from(placi).innerJoin(variante, eq(variante.id, placi.variantaId)).innerJoin(produse, eq(produse.id, variante.produsId)).innerJoin(depozite, eq(depozite.id, placi.depozitId)).where(eq(placi.cod, cod))
    if (!r) throw new Eroare(`${cod} nu există în evidență.`)
    const [inainte] = await tx.select().from(inventareBucati).where(and(eq(inventareBucati.inventarId, id), eq(inventareBucati.placaId, r.p.id)))
    const bucati = r.p.fel === 'dale' ? alte.bucati ?? inainte?.bucati ?? r.p.bucati : 1
    if (!Number.isInteger(bucati) || bucati < 1 || bucati > 100_000) throw new Eroare('Scrie câte bucăți ai numărat.')
    const raft = (alte.raft ?? '').trim().slice(0, 40) || inainte?.raft || ''
    await tx.insert(inventareBucati).values({ inventarId: id, placaId: r.p.id, bucati, raft, utilizatorId: u.id })
      .onConflictDoUpdate({ target: [inventareBucati.inventarId, inventareBucati.placaId], set: { bucati, raft, la: new Date(), utilizatorId: u.id } })
    return { ...cuNume(r), raft: raft || r.p.raft, numarate: bucati, depozit: r.depozit, nota: inainte ? 'repetata' : r.p.stare !== 'stoc' ? 'iesita' : r.p.depozitId !== inv.depozitId ? 'alt_depozit' : 'noua' }
  })
}
export async function scoateDinLista(u: Utilizator, id: string, cod: string) {
  cere(u, 'stoc')
  const inv = await gaseste(db, id)
  if (inv.inchisLa) throw new Eroare('Inventarul a fost închis.')
  const [p] = await db.select({ id: placi.id }).from(placi).where(eq(placi.cod, cod))
  if (p) await db.delete(inventareBucati).where(and(eq(inventareBucati.inventarId, id), eq(inventareBucati.placaId, p.id)))
}

/** Ce ar trebui să fie în depozit și nu s-a găsit. Marfa sosită după pornire nu intră la socoteală. */
async function deGasit(d: Db, inv: typeof inventare.$inferSelect) {
  return d.select(date).from(placi).innerJoin(variante, eq(variante.id, placi.variantaId)).innerJoin(produse, eq(produse.id, variante.produsId)).where(and(
    eq(placi.depozitId, inv.depozitId), eq(placi.stare, 'stoc'),
    q`not exists (select 1 from ${inventareBucati} b where b.inventar_id = ${inv.id} and b.placa_id = ${placi.id})`,
    q`not exists (select 1 from ${miscari} m where m.placa_id = ${placi.id} and m.in_depozit_id = ${inv.depozitId} and m.fel <> 'corectie' and m.la > ${inv.pornitLa.toISOString()})`,
  )).orderBy(asc(placi.raft), asc(placi.cod))
}

export async function fisaInventar(id: string) {
  const inv = await gaseste(db, id)
  const [[dep], gasite, lipsa] = await Promise.all([
    db.select().from(depozite).where(eq(depozite.id, inv.depozitId)),
    db.select({ ...date, numarate: inventareBucati.bucati, raftGasit: inventareBucati.raft, la: inventareBucati.la }).from(inventareBucati).innerJoin(placi, eq(placi.id, inventareBucati.placaId)).innerJoin(variante, eq(variante.id, placi.variantaId)).innerJoin(produse, eq(produse.id, variante.produsId))
      .where(eq(inventareBucati.inventarId, id)).orderBy(desc(inventareBucati.la)),
    inv.inchisLa ? [] : deGasit(db, inv),
  ])
  const ramase = inv.rezultat?.lipsa.length ? await db.select(date).from(placi).innerJoin(variante, eq(variante.id, placi.variantaId)).innerJoin(produse, eq(produse.id, variante.produsId)).where(and(inArray(placi.cod, inv.rezultat.lipsa), eq(placi.stare, 'stoc'))).orderBy(asc(placi.cod)) : []
  return {
    ...inv, depozit: dep!.nume, lipsa: lipsa.map(cuNume), ramase: ramase.map(cuNume),
    gasite: gasite.map((g) => ({ ...cuNume(g), raft: g.raftGasit || g.p.raft, numarate: g.numarate, nota: g.p.stare !== 'stoc' ? 'iesita' as const : g.p.depozitId !== inv.depozitId ? 'alt_depozit' as const : 'noua' as const })),
  }
}

/** Închide numărătoarea: mută ce era trecut în alt loc, corectează paleții, iar ce lipsește rămâne pe listă până confirmă cineva. */
export async function inchideInventar(u: Utilizator, id: string): Promise<RezultatInventar> {
  cere(u, 'stoc')
  return db.transaction(async (tx) => {
    const inv = await gaseste(tx, id, true)
    if (inv.inchisLa) throw new Eroare('Inventarul a fost deja închis.')
    const g = await tx.select({ p: placi, numarate: inventareBucati.bucati, raft: inventareBucati.raft }).from(inventareBucati).innerJoin(placi, eq(placi.id, inventareBucati.placaId)).where(eq(inventareBucati.inventarId, id)).for('update', { of: placi })
    if (!g.length) throw new Eroare('Nu ai găsit încă nicio bucată.')
    const rezultat: RezultatInventar = { gasite: g.length, mutate: [], lipsa: (await deGasit(tx, inv)).map((r) => r.p.cod), iesite: [], diferente: [] }
    for (const { p, numarate, raft } of g) {
      if (p.stare !== 'stoc') { rezultat.iesite.push(p.cod); continue }
      if (p.depozitId !== inv.depozitId) rezultat.mutate.push(p.cod)
      if (p.depozitId !== inv.depozitId || (raft && raft !== p.raft)) await mutaIn(tx, u, p, inv.depozitId, raft || (p.depozitId === inv.depozitId ? p.raft : ''))
      if (numarate !== p.bucati) {
        rezultat.diferente.push({ cod: p.cod, scriptic: p.bucati, gasit: numarate })
        await corecteazaBucati(tx, u, { ...p, depozitId: inv.depozitId }, numarate)
      }
    }
    await tx.update(inventare).set({ inchisLa: new Date(), rezultat }).where(eq(inventare.id, id))
    await noteaza(tx, u, 'inventar', id, `A închis inventarul: ${g.length} găsite, ${rezultat.lipsa.length} lipsă.`)
    return rezultat
  })
}
export async function confirmaLipsa(u: Utilizator, id: string, cod: string) {
  const inv = await gaseste(db, id)
  if (!inv.rezultat?.lipsa.includes(cod)) throw new Eroare(`${cod} nu este pe lista de lipsuri.`)
  const [p] = await db.select({ bucati: placi.bucati }).from(placi).where(eq(placi.cod, cod))
  await scoate(u, cod, { fel: 'lipsa', bucati: p!.bucati, motiv: 'Negăsită la inventar.' })
}
