import { sql } from 'drizzle-orm'
import { type AnyPgColumn, bigint, boolean, customType, date, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import type { Rol } from '@/lib/drepturi'
import type { Moneda } from '@/lib/numere'
import type { CorpOferta, Unitate } from '@/lib/oferta/tipuri'
import type { ModPret } from '@/lib/pret'
import type { FelPlaca } from '@/lib/stoc'
import type { PachetLucru } from '@/lib/oferta/lucru'
import type { FelSarcina, PasFlux } from '@/lib/program'
import type { Loc } from '@/lib/traseu'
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
  /** Unde lucrează; gol înseamnă peste tot. */
  depozitId: uuid('depozit_id').references((): AnyPgColumn => depozite.id),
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
  avansBp: integer('avans_bp').notNull().default(5000),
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
  /** Pozele de la clienți cer cont; cele ale plăcilor apar și pe ofertă. */
  privata: boolean('privata').notNull().default(false),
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
  /** Completat doar la actele adiționale: lucrarea pe care o schimbă și al câtelea act este. */
  actPentru: uuid('act_pentru').references((): AnyPgColumn => lucrari.id),
  actNr: integer('act_nr'),
}, (t) => [index('oferte_stare').on(t.stare), index('oferte_client').on(t.clientId), uniqueIndex('oferte_act').on(t.actPentru, t.actNr)])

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

/* ---------- Stoc și achiziții ---------- */

export const depozite = pgTable('depozite', {
  id: id(),
  nume: text('nume').notNull().unique(),
  adresa: text('adresa').notNull().default(''),
  loc: jsonb('loc').$type<Loc>(),
  activ: boolean('activ').notNull().default(true),
})

export const furnizori = pgTable('furnizori', {
  id: id(),
  nume: text('nume').notNull(),
  cif: text('cif').notNull().default(''),
  tara: text('tara').notNull().default(''),
  adresa: text('adresa').notNull().default(''),
  contact: text('contact').notNull().default(''),
  telefon: text('telefon').notNull().default(''),
  email: text('email').notNull().default(''),
  moneda: text('moneda').$type<Moneda>().notNull().default('EUR'),
  codSaga: text('cod_saga').notNull().default(''),
  note: text('note').notNull().default(''),
  activ: boolean('activ').notNull().default(true),
})

export const STARI_COMANDA = ['ciorna', 'trimisa', 'partiala', 'receptionata', 'anulata'] as const
export type StareComanda = (typeof STARI_COMANDA)[number]

export const comenziFurnizor = pgTable('comenzi_furnizor', {
  id: id(),
  numar: text('numar').notNull().unique(),
  furnizorId: uuid('furnizor_id').notNull().references(() => furnizori.id),
  depozitId: uuid('depozit_id').notNull().references(() => depozite.id),
  stare: text('stare').$type<StareComanda>().notNull().default('ciorna'),
  moneda: text('moneda').$type<Moneda>().notNull(),
  curs: integer('curs').notNull(),
  consignatie: boolean('consignatie').notNull().default(false),
  sosireLa: date('sosire_la'),
  note: text('note').notNull().default(''),
  creataDe: uuid('creata_de').notNull().references(() => utilizatori.id),
  creataLa: moment('creata_la').notNull().defaultNow(),
  trimisaLa: moment('trimisa_la'),
}, (t) => [index('comenzi_furnizor_stare').on(t.stare)])

export const comenziLinii = pgTable('comenzi_linii', {
  id: id(),
  comandaId: uuid('comanda_id').notNull().references(() => comenziFurnizor.id, { onDelete: 'cascade' }),
  ordine: integer('ordine').notNull(),
  variantaId: uuid('varianta_id').notNull().references(() => variante.id),
  fel: text('fel').$type<FelPlaca>().notNull(),
  lungimeMm: integer('lungime_mm').notNull(),
  latimeMm: integer('latime_mm').notNull(),
  bucati: integer('bucati').notNull(),
  /** Pe metru pătrat, în moneda comenzii. */
  pretBani: bani('pret_bani').notNull(),
  primite: integer('primite').notNull().default(0),
}, (t) => [index('comenzi_linii_comanda').on(t.comandaId)])

export const receptii = pgTable('receptii', {
  id: id(),
  numar: text('numar').notNull().unique(),
  comandaId: uuid('comanda_id').notNull().references(() => comenziFurnizor.id),
  document: text('document').notNull().default(''),
  data: date('data').notNull(),
  curs: integer('curs').notNull(),
  /** În lei, împărțit la suprafața sosită. */
  transportBani: bani('transport_bani').notNull().default(0),
  utilizatorId: uuid('utilizator_id').notNull().references(() => utilizatori.id),
  la: moment('la').notNull().defaultNow(),
}, (t) => [index('receptii_comanda').on(t.comandaId)])

export const STARI_PLACA = ['stoc', 'consumata', 'rebut', 'returnata', 'lipsa'] as const
export type StarePlaca = (typeof STARI_PLACA)[number]

export const placi = pgTable('placi', {
  id: id(),
  cod: text('cod').notNull().unique(),
  fel: text('fel').$type<FelPlaca>().notNull(),
  variantaId: uuid('varianta_id').notNull().references(() => variante.id),
  lungimeMm: integer('lungime_mm').notNull(),
  latimeMm: integer('latime_mm').notNull(),
  /** 1 la plăci și resturi; la dale, câte au rămas. */
  bucati: integer('bucati').notNull().default(1),
  stare: text('stare').$type<StarePlaca>().notNull().default('stoc'),
  depozitId: uuid('depozit_id').notNull().references(() => depozite.id),
  raft: text('raft').notNull().default(''),
  lot: text('lot').notNull().default(''),
  defecte: text('defecte').notNull().default(''),
  imagine: text('imagine').notNull().default(''),
  /** Cost real în lei pe metru pătrat. */
  costMpBani: bani('cost_mp_bani'),
  consignatie: boolean('consignatie').notNull().default(false),
  furnizorId: uuid('furnizor_id').references(() => furnizori.id),
  receptieId: uuid('receptie_id').references(() => receptii.id),
  linieId: uuid('linie_id').references(() => comenziLinii.id),
  parinteId: uuid('parinte_id').references((): AnyPgColumn => placi.id),
  creataLa: moment('creata_la').notNull().defaultNow(),
}, (t) => [index('placi_varianta').on(t.variantaId, t.stare), index('placi_depozit').on(t.depozitId, t.stare)])

export type FelMiscare = 'intrare' | 'mutare' | 'taiere' | 'consum' | 'rebut' | 'retur' | 'lipsa' | 'corectie'

/** Registrul stocului. Nu se modifică niciodată; soldul unui depozit = intrări − ieșiri. */
export const miscari = pgTable('miscari', {
  id: serial('id').primaryKey(),
  placaId: uuid('placa_id').notNull().references(() => placi.id),
  fel: text('fel').$type<FelMiscare>().notNull(),
  bucati: integer('bucati').notNull(),
  mm2: bani('mm2').notNull(),
  dinDepozitId: uuid('din_depozit_id').references(() => depozite.id),
  inDepozitId: uuid('in_depozit_id').references(() => depozite.id),
  ofertaId: uuid('oferta_id').references(() => oferte.id),
  utilizatorId: uuid('utilizator_id').references(() => utilizatori.id),
  la: moment('la').notNull().defaultNow(),
}, (t) => [index('miscari_placa').on(t.placaId)])

export const rezervari = pgTable('rezervari', {
  id: id(),
  placaId: uuid('placa_id').notNull().references(() => placi.id),
  bucati: integer('bucati').notNull().default(1),
  ofertaId: uuid('oferta_id').references(() => oferte.id),
  clientId: uuid('client_id').references(() => clienti.id),
  panaLa: date('pana_la').notNull(),
  utilizatorId: uuid('utilizator_id').notNull().references(() => utilizatori.id),
  creataLa: moment('creata_la').notNull().defaultNow(),
  incheiataLa: moment('incheiata_la'),
}, (t) => [index('rezervari_placa').on(t.placaId), index('rezervari_oferta').on(t.ofertaId)])

export type RezultatInventar = { gasite: number; mutate: string[]; lipsa: string[]; iesite: string[]; diferente: { cod: string; scriptic: number; gasit: number }[] }

export const inventare = pgTable('inventare', {
  id: id(),
  depozitId: uuid('depozit_id').notNull().references(() => depozite.id),
  pornitDe: uuid('pornit_de').notNull().references(() => utilizatori.id),
  pornitLa: moment('pornit_la').notNull().defaultNow(),
  inchisLa: moment('inchis_la'),
  rezultat: jsonb('rezultat').$type<RezultatInventar>(),
})

export const inventareBucati = pgTable('inventare_bucati', {
  inventarId: uuid('inventar_id').notNull().references(() => inventare.id, { onDelete: 'cascade' }),
  placaId: uuid('placa_id').notNull().references(() => placi.id),
  bucati: integer('bucati').notNull(),
  raft: text('raft').notNull().default(''),
  utilizatorId: uuid('utilizator_id').notNull().references(() => utilizatori.id),
  la: moment('la').notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.inventarId, t.placaId] })])

/* ---------- Lucrări, program, montaj ---------- */

export const STARI_LUCRARE = ['deschisa', 'terminata', 'anulata'] as const
export type StareLucrare = (typeof STARI_LUCRARE)[number]

export const lucrari = pgTable('lucrari', {
  id: id(),
  numar: text('numar').notNull().unique(),
  /** Oferta semnată din care a pornit. */
  ofertaId: uuid('oferta_id').notNull().unique().references((): AnyPgColumn => oferte.id),
  /** Oferta sau ultimul act adițional semnat: conținutul în vigoare. */
  ofertaCurentaId: uuid('oferta_curenta_id').notNull().references((): AnyPgColumn => oferte.id),
  stare: text('stare').$type<StareLucrare>().notNull().default('deschisa'),
  depozitId: uuid('depozit_id').references(() => depozite.id),
  adresa: text('adresa').notNull().default(''),
  contact: text('contact').notNull().default(''),
  telefon: text('telefon').notNull().default(''),
  loc: jsonb('loc').$type<Loc>(),
  /** Pentru atelier și montaj. */
  note: text('note').notNull().default(''),
  avansBp: integer('avans_bp').notNull().default(0),
  /** Linkul prin care clientul confirmă vizitele. */
  cheie: text('cheie').notNull().unique(),
  motivAnulare: text('motiv_anulare').notNull().default(''),
  creataLa: moment('creata_la').notNull().defaultNow(),
  incheiataLa: moment('incheiata_la'),
}, (t) => [index('lucrari_stare').on(t.stare)])

export const utilaje = pgTable('utilaje', {
  id: id(),
  nume: text('nume').notNull().unique(),
  depozitId: uuid('depozit_id').references(() => depozite.id),
  /** Cât duce într-o zi, în sutimi de mp; null când nu se măsoară așa. */
  mpPeZi: integer('mp_pe_zi'),
  activ: boolean('activ').notNull().default(true),
})

export const fluxuri = pgTable('fluxuri', {
  id: id(),
  nume: text('nume').notNull().unique(),
  implicit: boolean('implicit').notNull().default(false),
  activ: boolean('activ').notNull().default(true),
  pasi: jsonb('pasi').$type<PasFlux[]>().notNull(),
})

export const zileBlocate = pgTable('zile_blocate', { zi: date('zi').primaryKey(), motiv: text('motiv').notNull().default('') })

export const STARI_SARCINA = ['programata', 'inceputa', 'gata'] as const
export type StareSarcina = (typeof STARI_SARCINA)[number]
/** Ce a semnat clientul la predare, înghețat. */
export type ProcesVerbal = { lucrare: string; titlu: string; client: string; adresa: string; continut: PachetLucru[]; observatii: string; nume: string; semnatura: string | null; motivFaraSemnatura: string; la: string; predatDe: string }

export const sarcini = pgTable('sarcini', {
  id: id(),
  lucrareId: uuid('lucrare_id').notNull().references(() => lucrari.id, { onDelete: 'cascade' }),
  ordine: integer('ordine').notNull(),
  nume: text('nume').notNull(),
  fel: text('fel').$type<FelSarcina>().notNull(),
  stare: text('stare').$type<StareSarcina>().notNull().default('programata'),
  dela: date('dela').notNull(),
  panaLa: date('pana_la').notNull(),
  /** Zile lucrătoare cât ține și cât se așteaptă după ea; din ele se reface programul. */
  zile: integer('zile').notNull().default(1),
  pauza: integer('pauza').notNull().default(0),
  ora: text('ora').notNull().default(''),
  oraPana: text('ora_pana').notNull().default(''),
  utilajId: uuid('utilaj_id').references(() => utilaje.id),
  mp: integer('mp').notNull().default(0),
  note: text('note').notNull().default(''),
  confirmare: text('confirmare').$type<'' | 'confirmata' | 'alta_zi'>().notNull().default(''),
  confirmareMesaj: text('confirmare_mesaj').notNull().default(''),
  bifate: jsonb('bifate').$type<string[]>().notNull().default([]),
  terminataLa: moment('terminata_la'),
  terminataDe: uuid('terminata_de').references(() => utilizatori.id),
  procesVerbal: jsonb('proces_verbal').$type<ProcesVerbal>(),
}, (t) => [index('sarcini_lucrare').on(t.lucrareId), index('sarcini_zile').on(t.dela, t.panaLa)])

export const sarciniOameni = pgTable('sarcini_oameni', {
  sarcinaId: uuid('sarcina_id').notNull().references(() => sarcini.id, { onDelete: 'cascade' }),
  utilizatorId: uuid('utilizator_id').notNull().references(() => utilizatori.id),
}, (t) => [primaryKey({ columns: [t.sarcinaId, t.utilizatorId] }), index('sarcini_oameni_om').on(t.utilizatorId)])

export const pontaje = pgTable('pontaje', {
  id: id(),
  sarcinaId: uuid('sarcina_id').notNull().references(() => sarcini.id, { onDelete: 'cascade' }),
  utilizatorId: uuid('utilizator_id').notNull().references(() => utilizatori.id),
  inceputLa: moment('inceput_la').notNull().defaultNow(),
  sfarsitLa: moment('sfarsit_la'),
}, (t) => [index('pontaje_sarcina').on(t.sarcinaId), uniqueIndex('pontaje_unul').on(t.utilizatorId).where(sql`sfarsit_la is null`)])

export const lucrariPoze = pgTable('lucrari_poze', {
  id: id(),
  lucrareId: uuid('lucrare_id').notNull().references(() => lucrari.id, { onDelete: 'cascade' }),
  sarcinaId: uuid('sarcina_id').references(() => sarcini.id, { onDelete: 'set null' }),
  imagine: text('imagine').notNull(),
  nota: text('nota').notNull().default(''),
  utilizatorId: uuid('utilizator_id').notNull().references(() => utilizatori.id),
  la: moment('la').notNull().defaultNow(),
}, (t) => [index('lucrari_poze_lucrare').on(t.lucrareId)])

export const MODURI_PLATA = ['numerar', 'card', 'transfer'] as const
export type ModPlata = (typeof MODURI_PLATA)[number]

/** Bani notați pe lucrare. Nu sunt documente fiscale; o încasare greșită se anulează, nu se șterge. */
export const incasari = pgTable('incasari', {
  id: id(),
  lucrareId: uuid('lucrare_id').notNull().references(() => lucrari.id),
  data: date('data').notNull(),
  bani: bani('bani').notNull(),
  moneda: text('moneda').$type<Moneda>().notNull(),
  mod: text('mod').$type<ModPlata>().notNull(),
  document: text('document').notNull().default(''),
  utilizatorId: uuid('utilizator_id').notNull().references(() => utilizatori.id),
  la: moment('la').notNull().defaultNow(),
  anulataLa: moment('anulata_la'),
}, (t) => [index('incasari_lucrare').on(t.lucrareId)])
