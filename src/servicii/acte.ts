import { randomBytes } from 'node:crypto'
import { eq, max } from 'drizzle-orm'
import { db, lucrari, oferte, setari, type Db } from '@/db'
import { adaugaZile, azi } from '@/lib/data'
import { conduceLucrarea } from '@/lib/drepturi'
import { calculeazaOferta, reducereEfectivaBp, seAduna } from '@/lib/oferta/calcul'
import { Eroare, esteUuid, negasit, noteaza, type Utilizator } from './comun'
import { actDeschis, lucrareDeCondus } from './lucrari'

/** Pornește de la comanda în vigoare; ce se schimbă față de ea ajunge în act. */
export async function actNou(u: Utilizator, lucrareId: string): Promise<string> {
  return db.transaction(async (tx) => {
    const l = await lucrareDeCondus(tx, u, lucrareId)
    const [deschis] = await actDeschis(tx, lucrareId)
    if (deschis) throw new Eroare('Există deja un act adițional deschis. Termină-l sau renunță la el.')
    const [[o], [baza], [ultim], [s]] = await Promise.all([
      tx.select().from(oferte).where(eq(oferte.id, l.ofertaCurentaId)), tx.select({ numar: oferte.numar }).from(oferte).where(eq(oferte.id, l.ofertaId)),
      tx.select({ nr: max(oferte.actNr) }).from(oferte).where(eq(oferte.actPentru, lucrareId)), tx.select().from(setari),
    ])
    const nr = (ultim?.nr ?? 0) + 1
    // Variantele nealese au rămas în oferta semnată; în act intră doar ce s-a comandat.
    const corp = { pachete: o!.corp.pachete.filter(seAduna).map((p) => ({ ...p, alegere: '', selectat: true })) }
    const t = calculeazaOferta(corp, o!)
    const [act] = await tx.insert(oferte).values({
      numar: `${baza!.numar}-A${nr}`, titlu: o!.titlu, santier: o!.santier, clientId: o!.clientId, responsabilId: o!.responsabilId, moneda: o!.moneda, curs: o!.curs, cotaTvaBp: o!.cotaTvaBp,
      preturiCuTva: o!.preturiCuTva, discountBp: o!.discountBp, valabilaPana: adaugaZile(azi(), s!.valabilitateZile), note: '', corp, faraTvaBani: t.faraTvaBani, totalBani: t.totalBani,
      cheie: randomBytes(24).toString('base64url'), actPentru: l.id, actNr: nr,
    }).returning({ id: oferte.id })
    await noteaza(tx, u, 'oferta', act!.id, 'A deschis actul adițional.')
    await noteaza(tx, u, 'lucrare', l.id, `A deschis actul adițional ${nr}.`)
    return act!.id
  })
}

export async function renuntaLaAct(u: Utilizator, id: string) {
  if (!esteUuid(id)) throw negasit('Actul nu există.')
  await db.transaction(async (tx) => {
    const [o] = await tx.select().from(oferte).where(eq(oferte.id, id)).for('update')
    if (!o?.actPentru || !conduceLucrarea(u, o.responsabilId)) throw negasit('Actul nu există.')
    if (o.stare === 'acceptata' || o.stare === 'refuzata') throw new Eroare('Actul este deja încheiat.')
    await tx.update(oferte).set({ stare: 'refuzata', motivRefuz: 'Am renunțat la act.', decisaLa: new Date(), rev: o.rev + 1 }).where(eq(oferte.id, id))
    await noteaza(tx, u, 'oferta', id, 'A renunțat la act.')
    await noteaza(tx, u, 'lucrare', o.actPentru, `A renunțat la actul adițional ${o.actNr}.`)
  })
}

/** Comanda în vigoare, față de care se compară actul. */
export async function comandaInVigoare(d: Db, actPentru: string) {
  const [r] = await d.select({ o: oferte, stare: lucrari.stare, numar: lucrari.numar, ofertaId: lucrari.ofertaId }).from(lucrari).innerJoin(oferte, eq(oferte.id, lucrari.ofertaCurentaId)).where(eq(lucrari.id, actPentru))
  return r!
}
/** O reducere deja semnată de client nu mai cere aprobare. */
export const reducereSemnata = (o: { corp: Parameters<typeof reducereEfectivaBp>[0]; discountBp: number }) => reducereEfectivaBp(o.corp, o.discountBp)
