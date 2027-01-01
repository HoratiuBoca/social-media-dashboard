# Marmorex ERP, etapa 1: ofertare

## De ce

Ofertele se fac azi manual. Etapa 1 le mută în ERP și creează datele de care au nevoie etapele următoare: clienți, materiale, prețuri. E gata când o săptămână de oferte reale se face doar din ERP.

Produs original, cu nume, ecrane și texte proprii. Interfața este în română, pentru calculator și telefon.

## Ce intră

- **Cereri:** sursă, valoare estimată, responsabil, dată de revenire, jurnal de discuții, motivul pierderii, transformare în ofertă.
- **Clienți:** firmă sau persoană fizică, nivel de preț, prețuri speciale cu dată de expirare, cod Saga.
- **Catalog:** materiale, servicii și produse. Fiecare are variante (grosime, finisaj) cu cost, cod Saga și preț pe nivel.
- **Oferte:** pachete, linii simple, liste de piese, variante alternative, multiplicator, discount, marjă, versiuni păstrate.
- **Document:** PDF și pagină publică pe care clientul alege varianta și semnează.
- **Saga C:** fișier XML de probă dintr-o ofertă acceptată.
- **Setări:** date firmă, siglă, TVA, curs, note implicite, utilizatori, niveluri de preț.

## Ce nu intră acum

Trimitere automată pe email, verificare în doi pași, editor vizual de șabloane, stoc, comenzi, facturi fiscale, e-Factura. Primele trei încheie etapa 1 după ce echipa a încercat aplicația.

## Reguli

**Numere.** Banii se țin în bani (întreg), cantitățile în sutimi, dimensiunile în milimetri, procentele în sutimi de procent, cursul în zecimi de mie. Se rotunjește întâi cantitatea la două zecimale, apoi valoarea liniei, jumătatea în sus. Afișare: `1.234,56`.

**Listă de piese.** Piesă = lungime, lățime, bucăți, muchii finisate (două lungi, două scurte).
- Unitate MP: suprafața totală, plus pierderea în procente.
- Unitate ML: lungimea totală.
- Unitate BUC: numărul de bucăți.
- Muchiile finisate dau ml pentru serviciul de finisare ales, afișat ca rând separat.

**Preț.** Primul care există câștigă: preț special al clientului valabil azi, preț pe nivelul clientului, preț pe nivelul implicit, cost cu adaos sau marjă. Aplicația arată de unde vine prețul. Conversia RON/EUR folosește cursul ofertei, blocat la creare.

**Total.** Valoarea pachetului × multiplicator. Din pachetele cu același nume de alegere se adună doar cel selectat. Apoi discountul pe ofertă, apoi TVA (adăugat sau extras, după cum e oferta).

**Discount.** Fiecare utilizator are o limită. Reducerea reală față de lista de preț include și prețul schimbat de mână. Peste limită, oferta ajunge la un manager pentru aprobare.

**Stări.** Ciornă → (de aprobat) → trimisă → acceptată sau refuzată. Oferta trimisă e blocată. „Revizuiește” păstrează versiunea și deschide una nouă. Semnarea e posibilă doar pe ultima versiune trimisă și înainte de expirare.

**Alerte.** O ofertă trimisă fără răspuns devine galbenă la 7 zile și roșie la 14.

**Drepturi.**

| | Administrator | Manager | Vânzător |
| --- | --- | --- | --- |
| Costuri și marjă | da | da | nu |
| Ofertele și cererile altora | da | da | nu |
| Aprobă discount | da | da | nu |
| Catalog și prețuri | da | da | doar citire |
| Utilizatori și setări | da | nu | nu |

Costurile nu ajung în browser la cine nu are dreptul. Modificările de preț, ofertă, client și utilizator rămân în istoric.

## Variante luate în calcul

| Variantă | Pentru | Contra |
| --- | --- | --- |
| **Aplicație proprie, în etape** (aleasă) | Fluxul atelierului, e-Factura și Saga | Cel mai mult de construit |
| Pornit de la Odoo sau ERPNext | Facturare și stoc simplu gata făcute | Plăcile, piesele și desenul tot de la zero |
| Abonament la un program existent | Merge imediat | Fără e-Factura și Saga |

## Alegeri tehnice

- Next.js, TypeScript, PostgreSQL, Drizzle, Tailwind. O singură aplicație web.
- Corpul ofertei (pachete, linii, piese) e un document JSON validat, fiindcă versiunile sunt copii întregi. Liniile au identificatori stabili, folosiți de stoc și comenzi în etapele următoare.
- PDF generat pe server, fără browser.
- Saga: un modul construiește XML-ul, altul îl livrează. Acum livrarea e descărcare pentru Saga C. La trecerea pe Saga Web se schimbă doar livrarea.
- Date fictive până la primirea celor reale. Repository-ul e public, deci nu conține date de firmă.

## De verificat

- Cota de TVA (implicit 21%) se confirmă cu contabilul și se schimbă din Setări.
- Structura XML Saga vine dintr-un ghid din 2020. Se confirmă cu un fișier generat de Saga C.
