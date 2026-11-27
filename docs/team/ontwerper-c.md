# ontwerper-c — overdracht

## Opdracht
Ontwerpstap 7 (toegankelijkheid en catalogus) als **variant C**, in
`docs/ontwerpen/07-toegankelijkheid/variant-c/` met `bron/`. Brief en `spec-brief.md` in
`docs/ontwerpen/07-toegankelijkheid/`; ADR 0014, 0015, 0016, 0019, 0031. Controles en "Simulate
PNP" met de echte packages (`packages/qti-model`: `validate`, `checkSerializable`, de parser).
Andere varianten niet bekijken. Niet committen. Rapporteren: de richting in drie zinnen.

## Klaar
- 3b, 0b, 3b definitief, 3c, 3c definitief, stap 4, 5 en 6 variant C (alle opgeleverd; stap 4
  gewonnen door A, ADR 0034; jury's van 5 en 6 volgen).

## Richting stap 7: "De kantlijn" (the margin)
Alternatieve inhoud is een **kantlijnnotitie** zoals een opmerking in Word: je staat op een alinea
of selecteert een woord, kiest *Add alternative* (Ctrl+Alt+M) en een soort (gebarentaalvideo,
woordenlijst, vertaling, …); de notitie staat naast de inhoud waar ze bij hoort. Eén catalog per
plek, één kaart per notitie; ids typt niemand. Boven het vel de balk **Read as** (Simulate PNP als
werkplek, meerdere tegelijk aan): het vel toont wat die leerling krijgt, met de regel "wat er
gezegd wordt" voor voorlezen. Uitspraak: *Say it differently* (Ctrl+Alt+P) op een selectie, als
zin met velden → `data-ssml`. Hulpmiddelen (companion materials) als regel boven het vel.
- Model: blokken (p, img, math) met `cat`, `suppress`, aria; inline marks `<span data-m>` met
  cat/ssml/suppress/emphasis; `cats[]` met kaarten; `tools[]`.
- Controle: `QtiRp.validate` + `checkSerializable` op de XML, met pakketlijst voor CAT-03.
- Simulatie: leest de geparste boom van de XML (`QtiRp.parseXml`).

## Bezig
`bron/`: `engine-entry.ts`, `build.mjs`, `lib.mjs` staan er. Nog te schrijven: `shell.html` (uit
stap 6 variant C via een script), `app.js`, `test-paths.mjs`, `test-extra.mjs`, daarna
`index.html`, `kaart.md`, `rationale.md`, `bron/README.md`.

## Volgende stap
app.js bouwen → tests (Chromium en WebKit, alleen toetsenbord, axe) → XML valideren met beide
validators → kaart en rationale → overdracht bijwerken → kort rapporteren aan team-lead.
