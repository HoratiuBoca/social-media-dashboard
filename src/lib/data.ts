/** Ziua de azi în România, ca text AAAA-LL-ZZ. */
export const azi = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Bucharest' }).format(new Date())

export function adaugaZile(zi: string, n: number): string {
  const d = new Date(`${zi}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export const zileIntre = (dela: string, panala: string) =>
  Math.round((Date.parse(`${panala}T12:00:00Z`) - Date.parse(`${dela}T12:00:00Z`)) / 86_400_000)
export const ziDin = (d: Date) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Bucharest' }).format(d)
export const formatZi = (zi: string) => zi.split('-').reverse().join('.')
export const formatMoment = (d: Date) =>
  new Intl.DateTimeFormat('ro-RO', { timeZone: 'Europe/Bucharest', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d)

/* Scrise aici, nu cerute de la browser, ca să iasă la fel pe server și pe orice telefon. */
const ZILE = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă']
const LUNI = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie']
const parti = (zi: string) => { const d = new Date(`${zi}T12:00:00Z`); return { s: ZILE[d.getUTCDay()]!, z: d.getUTCDate(), l: LUNI[d.getUTCMonth()]! } }
/** „vineri, 12 martie” */
export const ziLunga = (zi: string) => { const p = parti(zi); return `${p.s}, ${p.z} ${p.l}` }
/** „vi 12 mar” */
export const ziScurta = (zi: string) => { const p = parti(zi); return `${p.s.slice(0, 2)} ${p.z} ${p.l.slice(0, 3)}` }
/** „vi 12 mar” sau „vi 12 – lu 15 mar” */
export const perioada = (dela: string, panaLa: string) => {
  if (dela === panaLa) return ziScurta(dela)
  const a = parti(dela), b = parti(panaLa)
  return `${a.s.slice(0, 2)} ${a.z}${a.l === b.l ? '' : ` ${a.l.slice(0, 3)}`} – ${ziScurta(panaLa)}`
}
/** „09:00–12:00”, „de la 09:00” sau gol */
export const interval = (ora: string, oraPana: string) => (ora && oraPana ? `${ora}–${oraPana}` : ora ? `de la ${ora}` : oraPana ? `până la ${oraPana}` : '')
export const durata = (secunde: number) => {
  const min = Math.floor(secunde / 60), h = Math.floor(min / 60)
  return h ? `${h} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`
}
