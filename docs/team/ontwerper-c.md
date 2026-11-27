# ontwerper-c — overdracht

## Opdracht
Ontwerpstap 6 (template-items) als **variant C**, in `docs/ontwerpen/06-template-items/variant-c/`
met `bron/`. Brief: `docs/ontwerpen/06-template-items/brief.md`; leidraad `spec-brief.md` (zelfde
map); ADR 0014, 0021, 0029, 0033, 0034, 0031. Voorbeeldweergave met de echte engine van
`packages/qti-model`. Andere varianten niet bekijken. Niet committen.

## Klaar
- 3b variant C, 0b variant C, 3b definitief, 3c variant C, 3c definitief, stap 4 variant C (alle
  gecommit; stap 4 gewonnen door A, ADR 0034).
- Stap 5 variant C (opgeleverd; jury volgt).
- **Stap 6 variant C "Schrijf één voorbeeld, laat het daarna variëren"** (nog niet gecommit):
  - `index.html`: de zes paden van de brief, met de gebundelde engine erin.
  - `kaart.md`, `rationale.md` (met vier voorstellen voor de ADR).
  - `bron/`: `shell.html`, `engine-entry.ts`, `formula.js`, `app.js`, `build.mjs`, `lib.mjs`,
    `test-paths.mjs`, `test-extra.mjs`, `README.md`.
  - Getest: beide testscripts groen in Chromium en WebKit (zes paden met alleen het toetsenbord,
    focus nooit op body; axe 11 toestanden zonder overtredingen); 10 XML-bestanden geldig met
    `validate.mjs` en `validate-xerces.mjs`. Trekkingen en scores komen uit
    `runTemplateProcessing` en `createItemSession`.

## Richting in het kort
De docent schrijft de vraag met echte getallen, selecteert een getal en kiest *Make it vary*
(Ctrl+Alt+V): het wordt een waarde met naam en bereik, en wat er stond blijft trekking 1. Het vel
toont altijd een echte trekking. Het juiste antwoord is `=a*b`. Onder het vel de trekkingstabel:
waarden als kolommen, trekkingen als rijen, voorwaarden erboven, F9 = opnieuw trekken, per rij
bewaren. De template-regels staan in de Rules-tab van de werkmap (groep "Before the question").

## Bezig
Niets. Geen onaffe bestanden.

## Volgende stap
Wachten op de jury's van stap 5 en 6. Let op: `index.html` van stap 6 bevat de gebundelde engine;
na wijzigingen in `packages/qti-model/src/rp` opnieuw `node build.mjs` draaien.
