export const ROLURI = ['admin', 'manager', 'vanzator', 'gestionar'] as const
export type Rol = (typeof ROLURI)[number]
export const NUME_ROL: Record<Rol, string> = { admin: 'Administrator', manager: 'Manager', vanzator: 'Vânzător', gestionar: 'Gestionar' }

export type Drept = 'costuri' | 'toate_ofertele' | 'aproba_discount' | 'catalog' | 'setari' | 'stoc' | 'achizitii' | 'vanzari'

const DREPTURI: Record<Rol, readonly Drept[]> = {
  admin: ['costuri', 'toate_ofertele', 'aproba_discount', 'catalog', 'setari', 'stoc', 'achizitii', 'vanzari'],
  manager: ['costuri', 'toate_ofertele', 'aproba_discount', 'catalog', 'stoc', 'achizitii', 'vanzari'],
  vanzator: ['vanzari'],
  gestionar: ['stoc'],
}
export const poate = (rol: Rol, drept: Drept) => DREPTURI[rol].includes(drept)
