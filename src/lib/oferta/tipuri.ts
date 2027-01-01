import { z } from 'zod'

export const UNITATI = ['MP', 'ML', 'BUC', 'ORA'] as const
export type Unitate = (typeof UNITATI)[number]
export const LATURI = ['fata', 'spate', 'stanga', 'dreapta'] as const
export type Latura = (typeof LATURI)[number]

const bani = z.number().int().min(0).max(1_000_000_000)
const procent = z.number().int().min(0).max(10_000)
const id = z.string().min(1).max(64)
const text = (max: number) => z.string().max(max)

export const Piesa = z.object({
  id,
  denumire: text(120),
  lungimeMm: z.number().int().min(0).max(100_000),
  latimeMm: z.number().int().min(0).max(100_000),
  bucati: z.number().int().min(0).max(10_000),
  muchii: z.object({ fata: z.boolean(), spate: z.boolean(), stanga: z.boolean(), dreapta: z.boolean() }),
})
export type Piesa = z.infer<typeof Piesa>

const Muchie = z.object({
  variantaId: id.nullable(),
  descriere: text(200),
  pretBani: bani,
  pretListaBani: bani.nullable(),
  costBani: bani.nullable(),
})
export type Muchie = z.infer<typeof Muchie>

export const Linie = z.object({
  id,
  fel: z.enum(['simpla', 'piese']),
  variantaId: id.nullable(),
  descriere: text(400),
  unitate: z.enum(UNITATI),
  /** Folosită doar la liniile simple; la cele cu piese se calculează. */
  cant: z.number().int().min(0).max(100_000_000),
  pretBani: bani,
  pretListaBani: bani.nullable(),
  costBani: bani.nullable(),
  reducereBp: procent,
  pierdereBp: procent,
  piese: z.array(Piesa).max(300),
  muchie: Muchie.nullable(),
})
export type Linie = z.infer<typeof Linie>

export const Pachet = z.object({
  id,
  denumire: text(120),
  multiplicator: z.number().int().min(1).max(1000),
  /** Pachetele cu aceeași alegere sunt variante între care clientul alege una. */
  alegere: text(60),
  selectat: z.boolean(),
  /** Clientul vede doar totalul pachetului. */
  cumulat: z.boolean(),
  linii: z.array(Linie).max(200),
})
export type Pachet = z.infer<typeof Pachet>

export const CorpOferta = z.object({ pachete: z.array(Pachet).max(60) }).superRefine((corp, ctx) => {
  const grupuri = new Map<string, number>()
  for (const p of corp.pachete) if (p.alegere) grupuri.set(p.alegere, (grupuri.get(p.alegere) ?? 0) + (p.selectat ? 1 : 0))
  for (const [nume, alese] of grupuri)
    if (alese !== 1) ctx.addIssue({ code: 'custom', message: `La „${nume}” trebuie aleasă exact o variantă.` })
})
export type CorpOferta = z.infer<typeof CorpOferta>

const nou = () => globalThis.crypto.randomUUID()

export const piesaNoua = (): Piesa => ({
  id: nou(), denumire: '', lungimeMm: 0, latimeMm: 0, bucati: 1,
  muchii: { fata: false, spate: false, stanga: false, dreapta: false },
})
export const linieNoua = (): Linie => ({
  id: nou(), fel: 'simpla', variantaId: null, descriere: '', unitate: 'BUC', cant: 100, pretBani: 0,
  pretListaBani: null, costBani: null, reducereBp: 0, pierdereBp: 0, piese: [], muchie: null,
})
export const pachetNou = (denumire = 'Pachet nou'): Pachet => ({
  id: nou(), denumire, multiplicator: 1, alegere: '', selectat: true, cumulat: false, linii: [],
})
