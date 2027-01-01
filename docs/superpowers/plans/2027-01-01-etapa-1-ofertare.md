# Etapa 1 Ofertare Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Romanian web app where a stone workshop turns a request into a priced, signed offer.

**Architecture:** One Next.js app. Pure, tested modules in `src/lib` hold money, quote maths, pricing, permissions and Saga XML. Server actions in `src/actions` check permissions and write to PostgreSQL. Pages in `src/app` only render and call actions.

**Tech Stack:** Next.js 16, React 19, TypeScript, Drizzle, PostgreSQL 16, Tailwind 4, @react-pdf/renderer, zod, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2027-01-01-etapa-1-ofertare-design.md`

## Global Constraints

- All UI copy in Romanian with comma-below diacritics (ș, ț).
- Integers only: bani, hundredths of a unit, millimetres, basis points, rate × 10 000.
- Round half up: quantity to 2 decimals first, then line value.
- Costs never reach a browser whose user lacks `costuri`.
- Fictional data only; the repository is public.

## Review Focus

- Romanian number input (`1.234,56`, `1234.5`, empty, letters): parsed or refused, never silently wrong.
- Two people editing the same offer: the second save is refused with a message, nothing is lost.
- Signing an expired, revised or already decided offer: refused with a clear message.
- A seller opening another seller's offer, PDF or XML by address: not found.
- Changing a catalogue price after an offer is sent: the sent offer does not change.

---

### Task 1: Project, numbers and quote maths

**Files:** `package.json`, `src/lib/numere.ts`, `src/lib/oferta/tipuri.ts`, `src/lib/oferta/calcul.ts`, tests beside each.

**Produces:** `parseSutimi(text): number | null`, `formatBani(n, moneda)`, `formatCant(n)`, `CorpOferta` (zod), `calculeazaLinie(linie)`, `calculeazaOferta(corp, optiuni): TotaluriOferta`, `reducereEfectiva(corp, discountBp)`.

- [ ] Failing tests: `47,19 × 663,00 = 31.286,97`; 3 treads 120 × 33 cm give 1,19 mp; edges give ml; alternatives count once; multiplier; VAT added and extracted
- [ ] Implement, run `npm test`, commit

### Task 2: Pricing, permissions, Saga XML

**Files:** `src/lib/pret.ts`, `src/lib/drepturi.ts`, `src/lib/saga/xml.ts`, tests beside each.

**Produces:** `rezolvaPret(intrare): PretRezolvat | null`, `poate(rol, drept): boolean`, `facturaSagaXml(date): { numeFisier, xml }`.

- [ ] Failing tests: price order, expired special price, markup vs margin, currency conversion; escaping and totals in XML; file name `F_<cif>_<numar>_<data>.xml`
- [ ] Implement, run, commit

### Task 3: Database, sign-in, demo data

**Files:** `src/db/{schema,index,migreaza,seed}.ts`, `src/lib/{parola,sesiune}.ts`, `drizzle/`.

**Produces:** tables, `db`, `cereUtilizator(drept?)`, `jurnal(...)`.

- [ ] Migration runs on an empty database; seed is repeatable; five wrong passwords lock the account for 15 minutes
- [ ] Commit

### Task 4: Clients, requests, catalogue, settings

**Files:** `src/actions/*.ts`, `src/app/(erp)/{clienti,cereri,catalog,setari}/`.

- [ ] Database tests for permissions and price changes in the log; commit

### Task 5: Offer editor and lifecycle

**Files:** `src/actions/oferte.ts`, `src/app/(erp)/oferte/`, `src/components/editor/`.

**Produces:** `salveazaOferta(id, rev, corp)`, `trimiteOferta`, `revizuieste`, `refuza`, `semneaza(token, ...)`.

- [ ] Database tests for every Review Focus line; commit

### Task 6: PDF, public page, signature, Saga download

**Files:** `src/lib/pdf/`, `src/app/o/[token]/`, `src/app/(erp)/oferte/[id]/{pdf,saga}/route.ts`.

- [ ] PDF opens and contains diacritics; signed offer stays as signed; commit

### Task 7: Board, today page, full run

**Files:** `src/app/(erp)/page.tsx`, `e2e/`.

- [ ] Browser test: request → offer → send → sign → Saga file, on desktop and phone widths; commit
