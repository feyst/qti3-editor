# ontwerper-c — overdracht

## Opdracht
Ontwerpstap 9 (stimuli en companion materials over items heen) als **variant C**, in
`docs/ontwerpen/09-stimuli-companion/variant-c/` met `bron/`. Brief en `spec-brief.md` in
`docs/ontwerpen/09-stimuli-companion/`; ADR 0015, 0031. Engine en validatie uit
`packages/qti-model`. Andere varianten niet bekijken. Niet committen.

## Klaar
- 3b, 0b, 3b definitief, 3c, 3c definitief, stap 4–8 variant C (opgeleverd en gecommit).
- **Stap 9 variant C "Gedeelde tekst als koptekst"** (nog niet gecommit):
  - `index.html`: de zes paden van de brief, met het gebundelde model erin.
  - `kaart.md`, `rationale.md` (met vier bevindingen en voorstellen).
  - `bron/`: `shell.html`, `engine-entry.ts`, `app.js`, `build.mjs`, `lib.mjs`, `test-paths.mjs`,
    `test-extra.mjs`, `README.md`.
  - Getest: beide testscripts groen in Chromium en WebKit (zes paden met alleen het toetsenbord,
    74 aanslagen, focus nooit op body; axe 11 toestanden zonder overtredingen); 36 XML-bestanden
    (vragen, stimuli, manifesten) geldig met `validate.mjs` en `validate-xerces.mjs`.

## Richting in het kort
Een stimulus staat in elke vraag als gedeeld gebied (zoals een koptekst in Word): Enter stapt
erin, de rest dimt, een band noemt de vragen die meeveranderen, Esc stapt eruit. Maken: alinea's
selecteren (Shift+↓) + *Make shared text* (Ctrl+Alt+H). Koppelen: vinklijst of *Insert shared
text* (Ctrl+Alt+I). Plaats als zin op het gebied (hier / links / rechts / de player beslist).
Hulpmiddelen over vragen: tabel vraag × hulpmiddel met "voor allemaal", gemarkeerde afwijkingen
en *Make the same* (Ctrl+Alt+T). Pakket en controle via de cp- en validatiefuncties van het model.

## Bezig
Niets. Geen onaffe bestanden.

## Volgende stap
Wachten op de lead. Bevindingen die bij anderen liggen (rationale.md): links/rechts met
`qti-layout-row`/`qti-layout-col6` als voorstel voor de ADR; STIM-01 en TEST-07 melden dezelfde
oorzaak; een ongebruikt bestand in het pakket is PKG-01; "voor allemaal" overschrijft niet.
