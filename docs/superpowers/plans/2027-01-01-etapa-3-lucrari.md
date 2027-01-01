# Etapa 3: plan de lucru

**Scop:** ofertă semnată → lucrare → program → atelier → montaj semnat, fără hârtie.
**Spec:** `docs/superpowers/specs/2027-01-01-etapa-3-lucrari-design.md`
**Constrângeri:** aceleași ca la etapele 1 și 2: numai întregi, text românesc, fără prețuri și costuri în pagina cui nu are dreptul, migrări care doar adaugă, fără date reale în repo.

## De urmărit

1. Două semnări ale aceluiași act sau o semnare după încheierea lucrării.
2. Lucrare fără piese, doar cu servicii: programul merge, mp este 0.
3. Montaj cerut prea devreme, într-o zi blocată sau într-o sâmbătă.
4. Cronometru uitat de ieri; doi oameni pe aceeași sarcină.
5. Piatră tăiată pentru lucrare și apoi adusă înapoi în stoc.

## Sarcini

- [x] **1. Baza și calculele.** `src/db/schema.ts`, `drizzle/0002_lucrari.sql`; `src/lib/program.ts` (`sarbatoare`, `calendar`, `programInapoi`, `primaZiMontaj`, `durataPas`, `zileSarcina`), `src/lib/traseu.ts` (`locDinText`, `ordineTraseu`, `linkTraseu`), `src/lib/oferta/lucru.ts` (`fisaDeLucru`, `mpDeLucru`), `src/lib/oferta/diferente.ts`. Teste pentru fiecare.
- [x] **2. Lucrarea.** `src/servicii/lucrari.ts` (deschidere la acceptare, listă, fișă, date, anulare, încasări, consum), `src/servicii/acte.ts`; legăturile din `oferte.ts` și `stoc.ts`. Teste.
- [x] **3. Programul.** `src/servicii/program.ts` (fluxuri, utilaje, zile blocate, programare, mutare, săptămână). Teste.
- [x] **4. Lucrul.** `src/servicii/sarcini.ts` (începe, pauză, gata, piese, poze, predare, vizită, traseu). Teste.
- [x] **5. Ecranele de birou.** `/lucrari`, `/lucrari/[id]`, `/program`, setări, acte în editor și pe pagina clientului, Azi, meniu.
- [x] **6. Ecranele de telefon.** `/sarcini/[id]`, `/v/[cheie]`, proces-verbal PDF, traseu.
- [x] **7. Încheiere.** `src/db/lucrari-demo.ts`, `e2e/lucrari.spec.ts`, capturi pe ambele teme și pe telefon, README, repetiția trecerii pe o copie, publicare.
