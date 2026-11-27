# Overdracht ontwerper-a

Stand: 2026-11-27. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
Ontwerpstap **4, scoring**, als variant A in `docs/ontwerpen/04-scoring/variant-a/` (met `bron/`),
volgens `04-scoring/brief.md`, met `spec-brief.md` als leidraad voor volledigheid. Stijl ADR 0031.
Drie lagen in één model, visuele regel-editor voor de volledige expressietaal, score-tester, tabellen,
toegankelijkheid. Zes paden. Opleveren: `index.html`, `kaart.md`, `rationale.md`, `bron/`. Niet committen;
andere varianten niet bekijken; richting in drie zinnen rapporteren.

## Klaar
- Eerdere stappen (3a definitief, 3b A, 3c A, 0b A, 0b definitief) opgeleverd en gecommit.
- Stap 4, richting **"The score sheet"**: scoring als werkmap met tabbladen Points · Variables · Rules;
  formules in Excel-stijl; Insert function, Function arguments en Evaluate formula; score-tester met de
  echte RP-engine van `packages/qti-model` (gebundeld).
- `index.html` (gebouwd) en `bron/`: `shell.html`, `fn.js` (64 expressies, parser, printer, typen,
  voorleestekst), `model.js` (QTI lezen/schrijven, standaardvorm + herkenning, MAXSCORE, tracer),
  `app.js`, `rules.js`, `engine-entry.ts`, `samples/` (5 items, `every-expression.xml` via
  `make-sample.mjs`), `scripts/build-tokens.mjs` (ongewijzigde kopie), `build.mjs --check`, `lib.mjs`,
  `run4a–d.mjs`, `test.mjs`; `media/map.svg`.
- Tests: `node bron/test.mjs` groen in Chromium en WebKit (101 controles per engine, 17 axe-staten),
  10 XML geldig in libxml2 en Xerces; `run4d` (donker en forced colors) axe schoon in beide engines.

## Bezig
- `kaart.md`, `rationale.md`, `bron/README.md`: nog te schrijven.

## Volgende stap
Kaart en rationale schrijven, `build.mjs --check` en de testrun herhalen, rapporteren aan de lead.
