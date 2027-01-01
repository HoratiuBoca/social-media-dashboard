# Marmorex ERP

Aplicația de lucru pentru Marmorex: cereri, clienți, catalog de pietre, oferte, semnătură online. Este etapa 1 din șase.

## Ce face acum

- **Azi**: pe cine suni, ofertele fără răspuns (galben la 7 zile, roșu la 14), reducerile de aprobat.
- **Cereri**: cine a sunat, ce vrea, când revii. Din cerere se face oferta.
- **Oferte**: pachete, variante între care clientul alege, piese cu dimensiuni și muchii marcate pe schiță, pierdere la tăiere, lei sau euro, cu sau fără TVA, versiuni.
- **Pagina clientului**: link propriu, alegerea variantei, semnătură pe telefon, PDF.
- **Catalog**: pietre cu poză, grosimi, finisaje, prețuri pe niveluri și prețuri speciale pe client.
- **Roluri**: vânzătorul vede doar ofertele lui și nu primește costurile. Reducerea peste limita lui trece pe la manager.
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

Datele demonstrative au utilizatorii `mara@exemplu.ro` (administrator), `ana@exemplu.ro` și `dan@exemplu.ro` (vânzători), parola `demo-marmorex`. Pe un server se încarcă doar cu `DATE_DEMO=da` și o `PAROLA_DEMO` proprie, de cel puțin 12 caractere.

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
- Materialele și pozele reale stau în `date-locale/`, care nu intră în git.
- Fontul este Outfit, sub licența din `assets/fonturi/OFL.txt`.
