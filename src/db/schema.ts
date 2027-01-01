import { bigint, boolean, customType, date, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import type { Rol } from '@/lib/drepturi'
import type { Moneda } from '@/lib/numere'
import type { CorpOferta, Unitate } from '@/lib/oferta/tipuri'
import type { ModPret } from '@/lib/pret'
import type { DocumentOferta } from '@/lib/oferta/document'

const id = () => uuid('id').primaryKey().defaultRandom()
const moment = (nume: string) => timestamp(nume, { withTimezone: true })
const bani = (nume: string) => bigint(nume, { mode: 'number' })

export const utilizatori = pgTable('utilizatori', {
  id: id(),
  nume: text('nume').notNull(),
  email: text('email').notNull().unique(),
  telefon: text('telefon').notNull().default(''),
  parola: text('parola').notNull(),
  rol: text('rol').$type<Rol>().notNull(),
  activ: boolean('activ').notNull().default(true),
  discountMaxBp: integer('discount_max_bp').notNull().default(500),
  incercariGresite: integer('incercari_gresite').notNull().default(0),
  blocatPana: moment('blocat_pana'),
})

export const sesiuni = pgTable('sesiuni', {
  /** Amprenta cheii din cookie, nu cheia însăși. */
  id: text('id').primaryKey(),
  utilizatorId: uuid('utilizator_id').notNull().references(() => utilizatori.id, { onDelete: 'cascade' }),
  expiraLa: moment('expira_la').notNull(),
})

export const setari = pgTable('setari', {
  id: integer('id').primaryKey().default(1),
  firma: text('firma').notNull(),
  cif: text('cif').notNull().default(''),
  regCom: text('reg_com').notNull().default(''),
  adresa: text('adresa').notNull().default(''),
  telefon: text('telefon').notNull().default(''),
  email: text('email').notNull().default(''),
  banca: text('banca').notNull().default(''),
  iban: text('iban').notNull().default(''),
  cotaTvaBp: integer('cota_tva_bp').notNull().default(2100),
  curs: integer('curs').notNull().default(50000),
  valabilitateZile: integer('valabilitate_zile').notNull().default(7),
  note: text('note').notNull().default(''),
})

export const niveluri = pgTable('niveluri', {
  id: id(),
  nume: text('nume').notNull().unique(),
  implicit: boolean('implicit').notNull().default(false),
})

export const clienti = pgTable('clienti', {
  id: id(),
  fel: text('fel').$type<'firma' | 'persoana'>().notNull(),
  nume: text('nume').notNull(),
  cif: text('cif').notNull().default(''),
  regCom: text('reg_com').notNull().default(''),
  codSaga: text('cod_saga').notNull().default(''),
  contact: text('contact').notNull().default(''),
  telefon: text('telefon').notNull().default(''),
  email: text('email').notNull().default(''),
  adresa: text('adresa').notNull().default(''),
  localitate: text('localitate').notNull().default(''),
  judet: text('judet').notNull().default(''),
  nivelId: uuid('nivel_id').notNull().references(() => niveluri.id),
  note: text('note').notNull().default(''),
  creatLa: moment('creat_la').notNull().defaultNow(),
}, (t) => [index('clienti_nume').on(t.nume)])

const octeti = customType<{ data: Buffer }>({ dataType: () => 'bytea' })

export const imagini = pgTable('imagini', {
  id: id(),
  tip: text('tip').notNull(),
  date: octeti('date').notNull(),
  la: moment('la').notNull().defaultNow(),
})

export type FelProdus = 'material' | 'serviciu' | 'produs'

export const produse = pgTable('produse', {
  id: id(),
  nume: text('nume').notNull(),
  fel: text('fel').$type<FelProdus>().notNull(),
  categorie: text('categorie').notNull(),
  unitate: text('unitate').$type<Unitate>().notNull(),
  imagine: text('imagine').notNull().default(''),
  activ: boolean('activ').notNull().default(true),
}, (t) => [index('produse_categorie').on(t.categorie)])

export const variante = pgTable('variante', {
  id: id(),
  produsId: uuid('produs_id').notNull().references(() => produse.id, { onDelete: 'cascade' }),
  grosimeMm: integer('grosime_mm'),
  finisaj: text('finisaj').notNull().default(''),
  codSaga: text('cod_saga').notNull().default(''),
  costBani: bani('cost_bani'),
  costMoneda: text('cost_moneda').$type<Moneda>().notNull().default('RON'),
  modPret: text('mod_pret').$type<ModPret>().notNull().default('fix'),
  modBp: integer('mod_bp').notNull().default(0),
  activ: boolean('activ').notNull().default(true),
}, (t) => [index('variante_produs').on(t.produsId)])

export const preturi = pgTable('preturi', {
  variantaId: uuid('varianta_id').notNull().references(() => variante.id, { onDelete: 'cascade' }),
  nivelId: uuid('nivel_id').notNull().references(() => niveluri.id, { onDelete: 'cascade' }),
  bani: bani('bani').notNull(),
  moneda: text('moneda').$type<Moneda>().notNull(),
}, (t) => [primaryKey({ columns: [t.variantaId, t.nivelId] })])

export const preturiClient = pgTable('preturi_client', {
  clientId: uuid('client_id').notNull().references(() => clienti.id, { onDelete: 'cascade' }),
  variantaId: uuid('varianta_id').notNull().references(() => variante.id, { onDelete: 'cascade' }),
  bani: bani('bani').notNull(),
  moneda: text('moneda').$type<Moneda>().notNull(),
  pana: date('pana'),
}, (t) => [primaryKey({ columns: [t.clientId, t.variantaId] })])

export const STARI_CERERE = ['noua', 'contactata', 'ofertata', 'pierduta'] as const
export type StareCerere = (typeof STARI_CERERE)[number]

export const cereri = pgTable('cereri', {
  id: id(),
  nume: text('nume').notNull(),
  telefon: text('telefon').notNull().default(''),
  email: text('email').notNull().default(''),
  sursa: text('sursa').notNull().default(''),
  lucrare: text('lucrare').notNull().default(''),
  valoareBani: bani('valoare_bani'),
  stare: text('stare').$type<StareCerere>().notNull().default('noua'),
  responsabilId: uuid('responsabil_id').notNull().references(() => utilizatori.id),
  clientId: uuid('client_id').references(() => clienti.id),
  revenireLa: date('revenire_la'),
  motivPierdere: text('motiv_pierdere').notNull().default(''),
  creataLa: moment('creata_la').notNull().defaultNow(),
}, (t) => [index('cereri_stare').on(t.stare)])

export const cereriNote = pgTable('cereri_note', {
  id: serial('id').primaryKey(),
  cerereId: uuid('cerere_id').notNull().references(() => cereri.id, { onDelete: 'cascade' }),
  utilizatorId: uuid('utilizator_id').notNull().references(() => utilizatori.id),
  text: text('text').notNull(),
  la: moment('la').notNull().defaultNow(),
})

export const STARI_OFERTA = ['ciorna', 'aprobare', 'trimisa', 'acceptata', 'refuzata'] as const
export type StareOferta = (typeof STARI_OFERTA)[number]

export const oferte = pgTable('oferte', {
  id: id(),
  numar: text('numar').notNull().unique(),
  titlu: text('titlu').notNull(),
  santier: text('santier').notNull().default(''),
  clientId: uuid('client_id').notNull().references(() => clienti.id),
  cerereId: uuid('cerere_id').references(() => cereri.id),
  responsabilId: uuid('responsabil_id').notNull().references(() => utilizatori.id),
  stare: text('stare').$type<StareOferta>().notNull().default('ciorna'),
  versiune: integer('versiune').notNull().default(1),
  moneda: text('moneda').$type<Moneda>().notNull().default('RON'),
  curs: integer('curs').notNull(),
  cotaTvaBp: integer('cota_tva_bp').notNull(),
  preturiCuTva: boolean('preturi_cu_tva').notNull().default(false),
  discountBp: integer('discount_bp').notNull().default(0),
  valabilaPana: date('valabila_pana').notNull(),
  note: text('note').notNull().default(''),
  corp: jsonb('corp').$type<CorpOferta>().notNull(),
  /** Crește la fiecare salvare; o salvare pornită de la un număr vechi e refuzată. */
  rev: integer('rev').notNull().default(1),
  faraTvaBani: bani('fara_tva_bani').notNull().default(0),
  totalBani: bani('total_bani').notNull().default(0),
  cheie: text('cheie').notNull().unique(),
  motivRefuz: text('motiv_refuz').notNull().default(''),
  trimisaLa: moment('trimisa_la'),
  decisaLa: moment('decisa_la'),
  creataLa: moment('creata_la').notNull().defaultNow(),
  actualizataLa: moment('actualizata_la').notNull().defaultNow(),
}, (t) => [index('oferte_stare').on(t.stare), index('oferte_client').on(t.clientId)])

export const oferteVersiuni = pgTable('oferte_versiuni', {
  id: id(),
  ofertaId: uuid('oferta_id').notNull().references(() => oferte.id, { onDelete: 'cascade' }),
  versiune: integer('versiune').notNull(),
  /** Exact ce vede clientul, fără costuri. */
  document: jsonb('document').$type<DocumentOferta>().notNull(),
  trimisaLa: moment('trimisa_la').notNull().defaultNow(),
  trimisaDe: uuid('trimisa_de').references(() => utilizatori.id),
  semnatDe: text('semnat_de'),
  semnatLa: moment('semnat_la'),
  semnatura: text('semnatura'),
}, (t) => [uniqueIndex('versiune_unica').on(t.ofertaId, t.versiune)])

export const contoare = pgTable('contoare', { serie: text('serie').primaryKey(), ultimul: integer('ultimul').notNull() })

export const jurnal = pgTable('jurnal', {
  id: serial('id').primaryKey(),
  utilizatorId: uuid('utilizator_id').references(() => utilizatori.id),
  fel: text('fel').notNull(),
  obiectId: text('obiect_id').notNull(),
  mesaj: text('mesaj').notNull(),
  la: moment('la').notNull().defaultNow(),
}, (t) => [index('jurnal_obiect').on(t.fel, t.obiectId)])
