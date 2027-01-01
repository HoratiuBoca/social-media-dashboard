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
