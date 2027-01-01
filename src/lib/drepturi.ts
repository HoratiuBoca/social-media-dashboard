export const ROLURI = ['admin', 'manager', 'vanzator', 'gestionar', 'atelier', 'montator'] as const
export type Rol = (typeof ROLURI)[number]
export const NUME_ROL: Record<Rol, string> = { admin: 'Administrator', manager: 'Manager', vanzator: 'Vânzător', gestionar: 'Gestionar', atelier: 'Atelier', montator: 'Montaj' }

export type Drept = 'costuri' | 'toate_ofertele' | 'aproba_discount' | 'catalog' | 'setari' | 'stoc' | 'achizitii' | 'vanzari' | 'lucrari' | 'planificare' | 'taiere'

const DREPTURI: Record<Rol, readonly Drept[]> = {
  admin: ['costuri', 'toate_ofertele', 'aproba_discount', 'catalog', 'setari', 'stoc', 'achizitii', 'vanzari', 'lucrari', 'planificare', 'taiere'],
  manager: ['costuri', 'toate_ofertele', 'aproba_discount', 'catalog', 'stoc', 'achizitii', 'vanzari', 'lucrari', 'planificare', 'taiere'],
  vanzator: ['vanzari'],
  gestionar: ['stoc', 'lucrari', 'taiere'],
  atelier: ['lucrari', 'taiere'],
  montator: ['lucrari'],
}
export const poate = (rol: Rol, drept: Drept) => DREPTURI[rol].includes(drept)

/* O lucrare este a celui care a făcut oferta. El o vede cu prețuri și o programează, ca un manager. */
type Cine = { id: string; rol: Rol }
export const vedeLucrarea = (u: Cine, responsabilId: string) => poate(u.rol, 'lucrari') || responsabilId === u.id
export const conduceLucrarea = (u: Cine, responsabilId: string) => poate(u.rol, 'planificare') || (responsabilId === u.id && poate(u.rol, 'vanzari'))
/** Ce poate face un om într-o sarcină pe care nu este trecut nimeni. */
const TREABA: Partial<Record<Rol, readonly string[]>> = { atelier: ['atelier', 'alta'], montator: ['masurare', 'montaj', 'alta'], gestionar: ['masurare', 'atelier', 'montaj', 'alta'] }
export const poateLucra = (u: Cine, s: { fel: string; oameni: readonly string[] }, responsabilId: string) =>
  s.oameni.includes(u.id) || conduceLucrarea(u, responsabilId) || u.rol === 'gestionar' || (!s.oameni.length && !!TREABA[u.rol]?.includes(s.fel))
