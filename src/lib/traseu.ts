export type Loc = { lat: number; lng: number }
export type Oprire = { id: string; loc: Loc | null; adresa: string; /** „09:00” sau gol */ ora: string }

const bun = (lat: number, lng: number): Loc | null =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat !== 0 || lng !== 0) ? { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 } : null

/** Locul dintr-un link de hartă sau din coordonate scrise: „47.0465, 21.9189”. */
export function locDinText(text: string): Loc | null {
  const t = text.trim()
  const nr = '(-?\\d{1,3}\\.\\d{3,})'
  for (const r of [`!3d${nr}!4d${nr}`, `[?&](?:q|query|ll|destination|daddr)=(?:loc:)?${nr}(?:,|%2C)\\s*\\+?${nr}`, `@${nr},${nr}`, `^${nr}\\s*[,;\\s]\\s*${nr}$`]) {
    const m = new RegExp(r, 'i').exec(t)
    if (m) return bun(Number(m[1]), Number(m[2]))
  }
  // Scris românește: „47,0465 21,9189”
  const ro = /^(-?\d{1,3}),(\d{3,})[\s;]+(-?\d{1,3}),(\d{3,})$/.exec(t)
  return ro ? bun(Number(`${ro[1]}.${ro[2]}`), Number(`${ro[3]}.${ro[4]}`)) : null
}
export const FARA_LOC = 'Nu am găsit locul. Lipește coordonatele, de exemplu 47.0465, 21.9189. Linkurile scurte nu le conțin.'
export const scrieLoc = (l: Loc) => `${l.lat}, ${l.lng}`

/** Distanța în linie dreaptă, în metri. Ajunge pentru ordinea opririlor. */
export function distanta(a: Loc, b: Loc): number {
  const r = (g: number) => (g * Math.PI) / 180
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2
  return Math.round(2 * 6_371_000 * Math.asin(Math.sqrt(h)))
}

const lungime = (start: Loc | null, o: Oprire[]) => {
  const p = [start, ...o.map((x) => x.loc), start].filter((x): x is Loc => !!x)
  return p.slice(1).reduce((a, x, i) => a + distanta(p[i]!, x), 0)
}
/** Cea mai scurtă ordine dus-întors. Opririle cu oră fixă rămân în ordinea orelor; cele fără loc merg la coadă. */
export function ordineTraseu<T extends Oprire>(start: Loc | null, opriri: T[]): T[] {
  const fixe = opriri.filter((o) => o.ora).sort((a, b) => a.ora.localeCompare(b.ora))
  const libere = opriri.filter((o) => !o.ora && o.loc)
  const ordineOre = new Map(fixe.map((o, i) => [o.id, i]))
  let r: T[] = [...fixe]
  for (const o of libere) {
    let bun: T[] = [], scurt = Infinity
    for (let i = 0; i <= r.length; i++) {
      const incercare = r.toSpliced(i, 0, o), l = lungime(start, incercare)
      if (l < scurt) { bun = incercare; scurt = l }
    }
    r = bun
  }
  const pastreazaOrele = (l: T[]) => l.filter((o) => o.ora).every((o, i) => ordineOre.get(o.id) === i)
  // Întoarce câte o bucată de drum cât timp traseul se scurtează.
  for (let schimbat = true, ture = 0; schimbat && ture < 50; ture++) {
    schimbat = false
    for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
      const t = [...r.slice(0, i), ...r.slice(i, j + 1).reverse(), ...r.slice(j + 1)]
      if (pastreazaOrele(t) && lungime(start, t) < lungime(start, r)) { r = t; schimbat = true }
    }
  }
  return [...r, ...opriri.filter((o) => !o.ora && !o.loc)]
}

/** Drumul întreg în Google Maps. Se deschide doar când apasă omul. */
export function linkTraseu(start: Loc | null, opriri: Pick<Oprire, 'loc' | 'adresa'>[]): string | null {
  const puncte = opriri.map((o) => (o.loc ? `${o.loc.lat},${o.loc.lng}` : o.adresa.trim())).filter(Boolean)
  if (!puncte.length) return null
  const p = new URLSearchParams({ api: '1', travelmode: 'driving', destination: puncte.at(-1)! })
  if (start) p.set('origin', `${start.lat},${start.lng}`)
  if (puncte.length > 1) p.set('waypoints', puncte.slice(0, -1).slice(0, 9).join('|'))
  return `https://www.google.com/maps/dir/?${p}`
}
