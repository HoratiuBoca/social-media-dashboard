import { adaugaZile, zileIntre } from './data'
import { rotunjesteImpartire } from './numere'

export const FELURI_SARCINA = ['masurare', 'atelier', 'montaj', 'alta'] as const
export type FelSarcina = (typeof FELURI_SARCINA)[number]
export const NUME_FEL_SARCINA: Record<FelSarcina, string> = { masurare: 'Măsurare', atelier: 'Atelier', montaj: 'Montaj', alta: 'Altele' }

/** Un pas dintr-un flux. `pauza` sunt zilele lucrătoare lăsate libere până la pasul următor. */
export type PasFlux = { nume: string; fel: FelSarcina; zile: number; pauza: number; utilajId: string | null; omId: string | null }

/* ---------- Zile lucrătoare ---------- */

/** Duminica Paștelui ortodox, în calendarul de azi. Valabil între 1900 și 2099. */
export function paste(an: number): string {
  const d = (19 * (an % 19) + 15) % 30
  const e = (2 * (an % 4) + 4 * (an % 7) - d + 34) % 7
  const iulian = d + e + 114
  const zi = `${an}-${String(Math.floor(iulian / 31)).padStart(2, '0')}-${String((iulian % 31) + 1).padStart(2, '0')}`
  return adaugaZile(zi, 13)
}
const FIXE: Record<string, string> = {
  '01-01': 'Anul Nou', '01-02': 'Anul Nou', '01-06': 'Boboteaza', '01-07': 'Sfântul Ioan', '01-24': 'Ziua Unirii', '05-01': 'Ziua Muncii', '06-01': 'Ziua Copilului',
  '08-15': 'Adormirea Maicii Domnului', '11-30': 'Sfântul Andrei', '12-01': 'Ziua Națională', '12-25': 'Crăciunul', '12-26': 'Crăciunul',
}
/** Sărbătoarea legală din ziua dată, sau null. */
export function sarbatoare(zi: string): string | null {
  const fixa = FIXE[zi.slice(5)]
  if (fixa) return fixa
  const n = zileIntre(paste(Number(zi.slice(0, 4))), zi)
  return n === -2 ? 'Vinerea Mare' : n === 0 || n === 1 ? 'Paștele' : n === 49 || n === 50 ? 'Rusaliile' : null
}
/** 1 luni … 7 duminică */
export const ziuaSaptamanii = (zi: string) => new Date(`${zi}T12:00:00Z`).getUTCDay() || 7
export const luniDin = (zi: string) => adaugaZile(zi, 1 - ziuaSaptamanii(zi))

export type Calendar = (zi: string) => boolean
export const calendar = (blocate: Iterable<string> = []): Calendar => {
  const b = new Set(blocate)
  return (zi) => ziuaSaptamanii(zi) < 6 && !b.has(zi) && !sarbatoare(zi)
}

const LIMITA = 1500
/** A n-a zi lucrătoare după (n > 0) sau înainte (n < 0) de ziua dată. Cu n = 0, ziua însăși. */
export function pasLucrator(zi: string, n: number, lucreaza: Calendar): string {
  const sens = n < 0 ? -1 : 1
  let z = zi
  for (let ramase = Math.abs(n), i = 0; ramase > 0; i++) {
    if (i > LIMITA) throw new Error('Nu există destule zile lucrătoare în calendar.')
    z = adaugaZile(z, sens)
    if (lucreaza(z)) ramase--
  }
  return z
}
export const primaLucratoare = (zi: string, lucreaza: Calendar) => (lucreaza(zi) ? zi : pasLucrator(zi, 1, lucreaza))

/** Zilele în care se lucrează efectiv la o sarcină. Prima zi se numără mereu, chiar dacă e sâmbătă. */
export function zileSarcina(s: { dela: string; panaLa: string }, lucreaza: Calendar): string[] {
  const r = [s.dela]
  for (let z = adaugaZile(s.dela, 1); z <= s.panaLa && r.length < LIMITA; z = adaugaZile(z, 1)) if (lucreaza(z) || z === s.panaLa) r.push(z)
  return r
}
export const sfarsit = (dela: string, zile: number, lucreaza: Calendar) => pasLucrator(dela, zile - 1, lucreaza)

/* ---------- Pașii unei lucrări ---------- */

/** Cât ține un pas: zilele lui din flux, sau mai mult dacă utilajul nu poate duce suprafața. Mp în sutimi. */
export const durataPas = (zile: number, mp: number, mpPeZi: number | null) =>
  Math.min(250, Math.max(1, zile, mpPeZi ? rotunjesteSus(mp, mpPeZi) : 0))
const rotunjesteSus = (a: number, b: number) => Math.floor((a + b - 1) / b)

export type PasCuDurata = { fel: FelSarcina; zile: number; pauza: number }
export type Interval = { dela: string; panaLa: string }

/** Pasul de care atârnă toate datele: ultimul montaj sau, în lipsa lui, ultimul pas. */
export const ancora = (pasi: { fel: FelSarcina }[]) => {
  const i = pasi.findLastIndex((p) => p.fel === 'montaj')
  return i < 0 ? pasi.length - 1 : i
}

/** Pune pașii înapoi de la ziua montajului; ce vine după montaj merge înainte. */
export function programInapoi(pasi: PasCuDurata[], montaj: string, lucreaza: Calendar): Interval[] {
  if (!pasi.length) return []
  const a = ancora(pasi)
  const r = new Array<Interval>(pasi.length)
  r[a] = { dela: montaj, panaLa: sfarsit(montaj, pasi[a]!.zile, lucreaza) }
  for (let i = a - 1; i >= 0; i--) {
    const panaLa = pasLucrator(r[i + 1]!.dela, -(1 + pasi[i]!.pauza), lucreaza)
    r[i] = { dela: pasLucrator(panaLa, 1 - pasi[i]!.zile, lucreaza), panaLa }
  }
  for (let i = a + 1; i < pasi.length; i++) {
    const dela = pasLucrator(r[i - 1]!.panaLa, 1 + pasi[i - 1]!.pauza, lucreaza)
    r[i] = { dela, panaLa: sfarsit(dela, pasi[i]!.zile, lucreaza) }
  }
  return r
}

/** Cea mai apropiată zi de montaj dacă primul pas începe azi sau în prima zi lucrătoare. */
export function primaZiMontaj(pasi: PasCuDurata[], azi: string, lucreaza: Calendar): string {
  let z = primaLucratoare(azi, lucreaza)
  for (let i = 0; i < ancora(pasi); i++) z = pasLucrator(sfarsit(z, pasi[i]!.zile, lucreaza), 1 + pasi[i]!.pauza, lucreaza)
  return z
}

/** Mp pe zi la o sarcină întinsă pe mai multe zile, în sutimi. */
export const mpPeZi = (mp: number, zile: number) => rotunjesteImpartire(mp, 1, Math.max(1, zile))
