# ontwerper-c — overdracht

## Opdracht
Ontwerpstap 7 (toegankelijkheid en catalogus) als **variant C**, in
`docs/ontwerpen/07-toegankelijkheid/variant-c/` met `bron/`. Brief en `spec-brief.md` in
`docs/ontwerpen/07-toegankelijkheid/`; ADR 0014, 0015, 0016, 0019, 0031. Controles en Simulate PNP
met de echte packages. Andere varianten niet bekijken. Niet committen.

## Klaar
- 3b, 0b, 3b definitief, 3c, 3c definitief, stap 4, 5 en 6 variant C (opgeleverd; stap 4 gewonnen
  door A, ADR 0034; jury's van 5 en 6 volgen).
- **Stap 7 variant C "De kantlijn"** (nog niet gecommit):
  - `index.html`: de zes paden van de brief, met het gebundelde model erin.
  - `kaart.md`, `rationale.md` (met drie bevindingen voor spec-analist en model-dev).
  - `bron/`: `shell.html`, `engine-entry.ts`, `app.js`, `build.mjs`, `lib.mjs`, `test-paths.mjs`,
    `test-extra.mjs`, `README.md`.
  - Getest: beide testscripts groen in Chromium en WebKit (zes paden met alleen het toetsenbord,
    focus nooit op body; axe 9 toestanden zonder overtredingen); 6 XML-bestanden geldig met
    `validate.mjs` en `validate-xerces.mjs`. De check is `validate` + `checkSerializable` van
    `packages/qti-model`.

## Richting in het kort
Alternatieve inhoud is een notitie in de kantlijn naast de inhoud (zoals een opmerking in Word):
*Add alternative* (Ctrl+Alt+M) op een blok of op geselecteerde woorden. Uitspraak als zin
(*Say it differently*, Ctrl+Alt+P) → `data-ssml`; *Do not read aloud* (Ctrl+Alt+R). Hulpmiddelen
als regel boven de tekst. Balk *Read as a student with …* = Simulate PNP als stand van het vel,
gelezen uit de geparste XML; dock met de check van het model, "What changes" en "All
alternatives".

## Bezig
Niets. Geen onaffe bestanden.

## Volgende stap
Wachten op de jury's van stap 5, 6 en 7. Bevindingen die bij anderen liggen (rationale.md):
`qti-minimum-length` heeft geen `unit` (spec-brief zegt van wel); `checkSerializable` zag die
XSD-fout niet; er is geen PNP-/voorleesfunctie in de packages.
