export const ROLURI = ['admin', 'manager', 'vanzator'] as const
export type Rol = (typeof ROLURI)[number]
export const NUME_ROL: Record<Rol, string> = { admin: 'Administrator', manager: 'Manager', vanzator: 'Vânzător' }

export type Drept = 'costuri' | 'toate_ofertele' | 'aproba_discount' | 'catalog' | 'setari'

const DREPTURI: Record<Rol, readonly Drept[]> = {
  admin: ['costuri', 'toate_ofertele', 'aproba_discount', 'catalog', 'setari'],
  manager: ['costuri', 'toate_ofertele', 'aproba_discount', 'catalog'],
  vanzator: [],
}
export const poate = (rol: Rol, drept: Drept) => DREPTURI[rol].includes(drept)
