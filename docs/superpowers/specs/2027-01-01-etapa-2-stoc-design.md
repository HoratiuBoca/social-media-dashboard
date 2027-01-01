# Etapa 2: stoc și achiziții

**De ce:** să se știe în orice clipă ce plăci și resturi există, unde sunt, pentru cine sunt puse deoparte și cât au costat. E gata când inventarul din ERP se potrivește cu cel din curte.

## Ce intră

- **Plăci, resturi, dale.** Fiecare placă și fiecare rest are codul lui (`P-0001`, `R-0001`). Dalele identice stau la un loc, ca palet cu număr de bucăți (`D-0001`).
- **Etichete QR** pe rolă 100 × 50 mm sau pe coală A4. Codul duce la fișa bucății.
- **Depozite** cu raft scris liber. Mutare dintr-un loc în altul.
- **Rezervări** pentru o ofertă sau un client, cu dată de expirare.
- **Tăiere:** placa iese, resturile intră cu cod propriu.
- **Furnizori, comenzi, recepție**, cu cost real pe metru pătrat (preț, curs și transport).
- **Inventar cu telefonul**, prin scanare sau cod scris.
- **Legături:** stocul liber apare în catalog, în alegerea pietrei din ofertă și pe ofertă; ce sosește și ce expiră apar pe pagina „Azi”.

## Ce nu intră

Consum pe comandă de producție (etapa 3), potrivirea venelor (etapa 4), facturi de la furnizori și trimiterea stocului în Saga (etapa 5). Pentru comparația cu Saga există deocamdată un fișier CSV cu mp pe articol.

## Reguli

**Suprafață.** Se ține în mm² întregi și se afișează în mp cu două zecimale.

**Cost.** Se ține pe metru pătrat, în lei. La recepție: preț × curs + transport împărțit la suprafața sosită. Restul moștenește costul pe mp al plăcii. Marfa în consignație nu intră în valoarea stocului. Costul ajunge doar la cine are dreptul „costuri”.

**Rezervare.**
- O placă are cel mult o rezervare activă; la dale, suma rezervărilor nu trece de numărul de bucăți.
- Expiră la data ei. Cât timp oferta este acceptată, nu mai expiră.
- La refuz se eliberează. La acceptare se eliberează plăcile din variantele nealese.
- Doi vânzători care rezervă aceeași placă în același timp: reușește unul singur.

**Tăiere.** Suma resturilor nu depășește placa și fiecare rest încape în ea, întors sau nu. O placă rezervată pentru altă lucrare nu se taie.

**Mișcări.** Orice intrare, ieșire sau mutare se scrie într-un registru care nu se modifică. Suma registrului este mereu egală cu stocul.

**Comandă la furnizor.** Ciornă → trimisă → recepționată parțial → recepționată. Se poate închide și cu ce a sosit. După trimitere, liniile nu se mai schimbă.

**Inventar.** Se face pe un depozit. La închidere: ce s-a găsit și era trecut în alt loc se mută aici; ce lipsește rămâne pe o listă și iese din stoc doar cu confirmare, bucată cu bucată.

## Drepturi

| | Vânzător | Gestionar (nou) | Manager, administrator |
|---|---|---|---|
| vede stocul, rezervă | da | da | da |
| adaugă, mută, taie, scoate, recepționează, inventariază | nu | da | da |
| furnizori și comenzi | nu | vede, fără prețuri | da |
| costuri | nu | nu | da |

## Alegerile mele

- Bibliotecile `qrcode` (desenează codul) și `jsqr` (îl citește cu camera). iPhone nu are cititor QR pentru pagini web, deci e nevoie de a doua.
- Pe pagina Stoc, plăcile sunt desenate toate la aceeași scară, cu poza pietrei. Se vede dintr-o privire ce rest e destul de mare.
- Comanda către furnizor se tipărește cu etichete în română și engleză.
