import { alias } from 'drizzle-orm/pg-core'
import { and, asc, desc, eq, inArray, isNull, lte, or } from 'drizzle-orm'
import { cereri, clienti, db, jurnal, lucrari, oferte, oferteVersiuni, utilizatori } from '@/db'
import { adaugaZile, azi, ziDin, zileIntre } from '@/lib/data'
import { poate } from '@/lib/drepturi'
import type { Utilizator } from './comun'

export const ZILE_GALBEN = 7
export const ZILE_ROSU = 14
export type Alerta = 'galben' | 'rosu' | null
export const alertaOferta = (o: { stare: string; trimisaLa: Date | null }, zi = azi()): { alerta: Alerta; zile: number } => {
  if (o.stare !== 'trimisa' || !o.trimisaLa) return { alerta: null, zile: 0 }
  const zile = zileIntre(ziDin(o.trimisaLa), zi)
  return { zile, alerta: zile >= ZILE_ROSU ? 'rosu' : zile >= ZILE_GALBEN ? 'galben' : null }
}

const inVigoare = alias(oferte, 'in_vigoare')
/** Actele adiționale apar cât sunt deschise, cu valoarea pe care o schimbă. După semnare, contează doar în lucrare. */
export async function listaOferte(u: Utilizator) {
  const r = await db.select({
    id: oferte.id, numar: oferte.numar, titlu: oferte.titlu, stare: oferte.stare, versiune: oferte.versiune, moneda: oferte.moneda, curs: oferte.curs,
    faraTvaBani: oferte.faraTvaBani, totalBani: oferte.totalBani, valabilaPana: oferte.valabilaPana, trimisaLa: oferte.trimisaLa, decisaLa: oferte.decisaLa,
    creataLa: oferte.creataLa, client: clienti.nume, responsabil: utilizatori.nume, responsabilId: oferte.responsabilId, actNr: oferte.actNr, comandaBani: inVigoare.totalBani,
  }).from(oferte).innerJoin(clienti, eq(clienti.id, oferte.clientId)).innerJoin(utilizatori, eq(utilizatori.id, oferte.responsabilId))
    .leftJoin(lucrari, eq(lucrari.id, oferte.actPentru)).leftJoin(inVigoare, eq(inVigoare.id, lucrari.ofertaCurentaId))
    .where(and(or(isNull(oferte.actPentru), inArray(oferte.stare, ['ciorna', 'aprobare', 'trimisa'])), poate(u.rol, 'toate_ofertele') ? undefined : eq(oferte.responsabilId, u.id))).orderBy(desc(oferte.actualizataLa)).limit(1000)
  const zi = azi()
  return r.map(({ comandaBani, ...o }) => ({
    ...o, ...(o.actNr ? { titlu: `Act adițional ${o.actNr}, ${o.titlu}`, totalBani: o.totalBani - (comandaBani ?? 0) } : {}), ...alertaOferta(o, zi), expirata: o.stare === 'trimisa' && o.valabilaPana < zi,
  }))
}

export async function panouAzi(u: Utilizator) {
  const zi = azi()
  const ale = poate(u.rol, 'toate_ofertele') ? undefined : eq(cereri.responsabilId, u.id)
  const [lista, deSunat] = await Promise.all([
    listaOferte(u),
    db.select({ id: cereri.id, nume: cereri.nume, telefon: cereri.telefon, lucrare: cereri.lucrare, revenireLa: cereri.revenireLa, responsabil: utilizatori.nume })
      .from(cereri).innerJoin(utilizatori, eq(utilizatori.id, cereri.responsabilId))
      .where(and(ale, inArray(cereri.stare, ['noua', 'contactata', 'ofertata']), lte(cereri.revenireLa, zi))).orderBy(asc(cereri.revenireLa)).limit(50),
  ])
  const dela = adaugaZile(zi, -90)
  const decise = lista.filter((o) => !o.actNr && o.decisaLa && ziDin(o.decisaLa) >= dela)
  const agenti = [...Map.groupBy(decise, (o) => o.responsabil)].map(([nume, o]) => {
    const castigate = o.filter((x) => x.stare === 'acceptata')
    return { nume, decise: o.length, castigate: castigate.length, rata: Math.round((castigate.length / o.length) * 100) }
  }).sort((a, b) => b.rata - a.rata)
  return { oferte: lista, deSunat, agenti }
}

export async function istoricOferta(id: string) {
  const [pasi, versiuni] = await Promise.all([
    db.select({ id: jurnal.id, mesaj: jurnal.mesaj, la: jurnal.la, cine: utilizatori.nume }).from(jurnal).leftJoin(utilizatori, eq(utilizatori.id, jurnal.utilizatorId))
      .where(and(eq(jurnal.fel, 'oferta'), eq(jurnal.obiectId, id))).orderBy(desc(jurnal.la), desc(jurnal.id)).limit(60),
    db.select({ versiune: oferteVersiuni.versiune, trimisaLa: oferteVersiuni.trimisaLa, semnatDe: oferteVersiuni.semnatDe }).from(oferteVersiuni).where(eq(oferteVersiuni.ofertaId, id)).orderBy(desc(oferteVersiuni.versiune)),
  ])
  return { pasi, versiuni }
}
