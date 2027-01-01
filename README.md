# Marmorex ERP

Aplicația de lucru pentru Marmorex: cereri, clienți, catalog de pietre, oferte, semnătură online, stoc de plăci, comenzi la furnizori, program de lucru și montaj pe telefon. Sunt gata etapele 1, 2 și 3 din șase.

## Ce face acum

- **Azi**: pe cine suni, ofertele fără răspuns (galben la 7 zile, roșu la 14), reducerile de aprobat.
- **Cereri**: cine a sunat, ce vrea, când revii. Din cerere se face oferta.
- **Oferte**: pachete, variante între care clientul alege, piese cu dimensiuni și muchii marcate pe schiță, pierdere la tăiere, lei sau euro, cu sau fără TVA, versiuni.
- **Pagina clientului**: link propriu, alegerea variantei, semnătură pe telefon, PDF.
- **Catalog**: pietre cu poză, grosimi, finisaje, prețuri pe niveluri și prețuri speciale pe client.
- **Stoc**: fiecare placă și fiecare rest au cod, loc, lot și poză, iar dalele stau pe palet, cu un singur cod. Plăcile se văd la scară. Din ofertă se rezervă exact placa dorită.
- **Etichete**: PDF cu cod QR, pe rolă de 100 × 50 mm sau pe A4. Camera telefonului deschide fișa bucății.
- **Tăiere**: placa iese din stoc, iar resturile păstrate primesc coduri proprii.
- **Inventar**: cu telefonul, mai mulți oameni deodată. La final arată ce lipsește, ce era în alt loc și ce dale s-au numărat altfel.
- **Achiziții**: furnizori, comenzi cu PDF în română și engleză, recepție pe bucăți, costul cu transport și curs, marfă în consignație.
- **Lucrări**: oferta semnată devine singură o lucrare blocată. O schimbare se face prin act adițional semnat de client, iar până atunci rămâne valabilă comanda veche. Avansul și încasările se notează, cu restul de plată la vedere.
- **Program**: alegi ziua montajului, iar pașii își iau singuri datele înapoi de la ea, peste weekend, sărbători legale și zile blocate. Calendar pe oameni, pe utilaje (cu mp pe zi) și pe tip de lucru. Un pas se trage cu mouse-ul.
- **Atelier**: fiecare își vede pașii pe telefon, pornește cronometrul, bifează piesele și scanează placa pe care o taie.
- **Montaj**: lucrările zilei, adresa în hartă, traseul în ordinea bună, poze, semnătura clientului și procesul-verbal PDF. Clientul confirmă ziua dintr-un link, fără cont.
- **Roluri**: vânzătorul vede doar ofertele lui și nu primește costurile. Reducerea peste limita lui trece pe la manager. Gestionarul lucrează cu stocul și recepția, fără oferte, clienți și costuri. Atelierul și montajul văd lucrările fără niciun preț.
- **Saga**: fișier XML de probă dintr-o ofertă acceptată. Nu este factură fiscală.

## Pornire pe calculator

Ai nevoie de Node 22 și PostgreSQL 16.

```bash
npm install
cp .env.example .env      # completează DATABASE_URL
npm run db:migrate
npm run db:seed           # opțional: firme, persoane și prețuri inventate
npm run dev
```

Datele demonstrative au utilizatorii `mara@exemplu.ro` (administrator), `ana@exemplu.ro` și `dan@exemplu.ro` (vânzători), `gelu@exemplu.ro` (gestionar), `relu@exemplu.ro` și `tibi@exemplu.ro` (atelier), `sorin@exemplu.ro` și `nelu@exemplu.ro` (montaj), parola `demo-marmorex`. Pe un server se încarcă doar cu `DATE_DEMO=da` și o `PAROLA_DEMO` proprie, de cel puțin 12 caractere. `npm run db:stoc-demo` adaugă doar stocul demonstrativ, pe o bază care are deja catalog și niciun depozit, iar `npm run db:lucrari-demo` adaugă lucrările, pe o bază fără utilaje.

Pe un server real, pune `ADMIN_EMAIL` și `ADMIN_PAROLA` (cel puțin 10 caractere) înainte de `npm run db:migrate`. Pe o bază goală se creează primul administrator.

## Verificare

```bash
npm run typecheck
npm test                  # cere o bază goală `marmorex_test`
npm run build && npm run e2e   # cere o bază goală `marmorex_e2e`, pe care o golește
```

## De știut

- Banii sunt ținuți în bani, dimensiunile în milimetri, cantitățile în sutimi. Nicăieri nu se folosesc numere cu virgulă.
- O ofertă trimisă nu se mai schimbă. Pentru modificări se deschide o versiune nouă.
- Pozele de la client se văd doar cu un cont deschis.
- Distanțele din traseu sunt în linie dreaptă. Drumul îl face aplicația de hărți a telefonului.
- Orice schimbare de stoc lasă o mișcare în registru. Stocul este suma mișcărilor.
- Eticheta conține adresa din `ADRESA_PUBLICA`. Dacă adresa se schimbă, scanarea din aplicație merge în continuare, pentru că se uită doar la cod.
- Camera pornește doar pe o adresă cu HTTPS sau pe `localhost`.
- Materialele și pozele reale stau în `date-locale/`, care nu intră în git.
- Fontul este Outfit, sub licența din `assets/fonturi/OFL.txt`.
