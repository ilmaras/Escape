# Escape · Pabėgimo kambarių rezervavimas

Klaipėdos universiteto Naudotojo sąsajų technologijų egzamino projektas.

Lankytojas gali apžiūrėti keturis kambarius, pasirinkti dieną ir palyginti laisvus laikus dar prieš registruodamasis. Prisijungti reikia tik norint rezervuoti. Po prisijungimo ar registracijos programa grąžina lankytoją prie pasirinkto seanso ir dar kartą patikrina jo užimtumą.

Viena grupė rezervuoja visą seansą. Skiltyje **Mano rezervacijos** galima keisti laiką bei dalyvių skaičių arba atšaukti rezervaciją.

## Paleidimas

Projektas išbandytas su „Node.js“ 24.21.0, npm 11.19.0 ir „Angular“ 22.3.4. Naudojamas į „Node.js“ įtrauktas `node:sqlite` modulis. Atskirai diegti SQLite ar „Angular CLI“ nereikia.

Atverkite du terminalus projekto šakniniame aplanke, kuriame yra [package.json](package.json). Pirmajame įdiekite priklausomybes ir paleiskite vietinį API.

```bash
npm ci
npm run api
```

Antrajame paleiskite „Angular“ kūrimo serverį.

```bash
npm start
```

Atverkite [programą naršyklėje](http://localhost:4200/). Abu terminalus palikite veikti. Baigę kiekviename paspauskite `Ctrl+C`.

Jei nepavyksta įkelti kambarių, patikrinkite [kambarių API](http://127.0.0.1:3000/api/rooms). Veikiantis serveris grąžina keturių kambarių sąrašą JSON formatu.

## Kaip pamatyti užimtumo pokyčius

1. Įprastame ir privačiame naršyklės languose atverkite programą. Abiejuose pasirinkite **Švyturio paslaptį** ir rytojaus datą.
2. Pirmame lange pasirinkite laisvą laiką ir spauskite **Rezervuoti**. Pasirinkite **Registruotis** ir sukurkite paskyrą su išgalvotu el. pašto adresu. Slaptažodį turi sudaryti 8–128 simboliai. Jis turi skirtis nuo el. pašto adreso.
3. Nurodykite 3 dalyvius ir patvirtinkite rezervaciją. Antrame lange tas laikas taps užimtas be puslapio perkrovimo. Užimtumą mato ir neprisijungęs lankytojas.
4. Pirmame lange skiltyje **Mano rezervacijos** pakeiskite laiką ir išsaugokite. Antrame lange ankstesnis laikas atsilaisvins, o naujasis taps užimtas.
5. Spauskite **Atšaukti**. Iš pradžių pažymėtas atsakymas **Ne**, todėl paspaudus `Enter` rezervacija išliks. Pasirinkus **Taip, atšaukti**, seansas vėl taps laisvas.

## Kaip veikia sistema

- **Sąsaja.** [„Angular Router“](src/app/app.routes.ts) susieja puslapius ir saugo rezervacijų maršrutus. Sąsaja prisitaiko prie ekrano pločio. Numatytoji tema tamsi, o pasirinktą temą naršyklė išsaugo `localStorage`.
- **Užimtumas.** Kambario puslapyje ir rezervacijos formoje [RoomService](src/app/room-service.ts) kas sekundę tikrina, ar galima atnaujinti seansų sąrašą. Kol laukiama atsakymo, kita užklausa nesiunčiama. Pokytis matomas gavus atsakymą. Išėjus iš puslapio periodinės užklausos nutrūksta.
- **Prieiga.** [Vietinis HTTP API](DB/api.mjs) nustato rezervacijos savininką pagal prisijungimo sesiją. Ji galioja vieną valandą. Naudotojas gali peržiūrėti ir keisti tik savo rezervacijas.
- **Rezervavimas.** [Serveris](DB/reservations.mjs) tikrina, ar seansas egzistuoja, ar dar neprasidėjo ir ar dalyvių skaičius atitinka kambario ribas. Unikalus `reservations.session_id` neleidžia dviem grupėms užimti to paties seanso. Nepavykus pakeisti laiko, ankstesnė rezervacija išlieka.

## Demonstraciniai duomenys

Saugykloje pateikta [SQLite bazė](DB/data/escape.db). Jei jos nėra, [paleidžiant API](DB/sqlite.mjs) ji sukuriama automatiškai. Kiekvieną kartą paleidžiant API papildomas septynių dienų tvarkaraštis nuo šiandienos. Kiekvienam kambariui skiriami keturi laikai – 12, 15, 18 ir 20 val. Ankstesni įrašai išlieka.

Programa skirta vietinei demonstracijai. Registruodamiesi naudokite išgalvotus duomenis ir kitur nenaudojamą slaptažodį. Paskyros, prisijungimo sesijos ir rezervacijos saugomos tame pačiame bazės faile.

## Patikra

```bash
npm run build
npm test -- --watch=false
npm run test:backend
```

Pirmoji komanda sukompiliuoja programą. Antroji paleidžia 3 „Angular“ testus, trečioji – 12 API ir 2 SQLite testus. Serverio testams naudojama atskira bazė atmintyje, todėl demonstraciniai įrašai nesikeičia.

© 2026 Ilmaras Tarikas · Klaipėdos universitetas, JMNTS25.
