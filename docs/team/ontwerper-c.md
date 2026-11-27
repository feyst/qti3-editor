# ontwerper-c — overdracht

## Opdracht
Ontwerpstap 8 (toets-samensteller) als **variant C**, in
`docs/ontwerpen/08-toets-samensteller/variant-c/` met `bron/`. Brief en `spec-brief.md` in
`docs/ontwerpen/08-toets-samensteller/`; ADR 0015, 0021, 0029, 0033, 0034, 0031. Engine uit
`packages/qti-model` voor elke berekening. Niet in variant-b kijken. Niet committen.

## Klaar
- 3b, 0b, 3b definitief, 3c, 3c definitief, stap 4–7 variant C (opgeleverd en gecommit; stap 4
  gewonnen door A, ADR 0034; jury's van 5, 6, 7 volgen).
- **Stap 8 variant C "Het draaiboek"** (nog niet gecommit):
  - `index.html`: de zes paden van de brief, met het gebundelde model erin; tweede document met
    60 vragen in 6 secties.
  - `kaart.md`, `rationale.md` (met vier bevindingen en voorstellen).
  - `bron/`: `shell.html`, `engine-entry.ts`, `app.js`, `build.mjs`, `lib.mjs`, `test-paths.mjs`,
    `test-extra.mjs`, `README.md`.
  - Getest: beide testscripts groen in Chromium en WebKit (zes paden met alleen het toetsenbord,
    84 aanslagen, focus nooit op body; axe 9 toestanden zonder overtredingen); 8 XML-bestanden
    geldig met `validate.mjs` en `validate-xerces.mjs`.

## Richting in het kort
De toets is één tabel (treegrid): rijen = part, secties, vragen; kolommen = de regels (Pick,
Order, Time, Tries, Weight, Path), met geërfde waarden cursief en "↑ from …". Rechts een kolom
per gesimuleerde afname (soort leerling + seed). Padregels, toetsscore en berichten zijn zinnen
met velden; de formules staan in de Rules-tab van de werkmap.

## Bezig
Niets. Geen onaffe bestanden.

## Volgende stap
Wachten op de lead. Bevindingen die bij anderen liggen (rationale.md): toetsfuncties mogen niet
in een padregel (EXPR-02) → hulp-outcome `SCORE_<sectie>` als standaardvorm; er is geen
toets-sessie in het package (kiezen, husselen, vertakken); het percentage telt over de afgenomen
vragen; de betekenis van `EXIT_SECTION` op een sectie.
