# Overdracht frontend-overig

Bijgewerkt: 2026-12-04.

## Opdracht
XML-weergave afmaken (breed, ingesprongen, licht/donker) en stap 3c afbouwen (slider, media, drawing, upload, end attempt, custom, PCI, zin met velden, scoringskeuze). Brief: `docs/ontwerpen/03-interactie-editors/3c/definitief/overige.md`, ADR 0032 en 0029. Commits doet de lead.

## Klaar
- XML-weergave: `prettyXml.ts` (+ test), `.qe-xml` in `app.css` (volle breedte, mono, `white-space: pre`, scrollbaar), `e2e/xml-view.spec.ts` (breedte, mono, inspringing, axe in licht/donker/forced colors, screenshot per modus).
- Gedeeld 3c: `interactions/sentence.ts`, `scoringModel.ts`, `texts-overige.ts`, `ix-overige.css`, `E2E_PORT`/`E2E_OUT` in playwright.config.ts.
- Slider, media, drawing, upload, end attempt, custom, PCI: gebouwd (zie `git log 29399f9`).
- Scoringskeuze: `scoring.ts`, `itemBridge.ts`, `ScoringChoice.tsx`, `scorerRubric.ts`, `texts-scoring.ts`. Nieuw: `interactionProps/index.tsx` zet ScoringChoice in een eigen sectie "Scoring" onder het panel van elke 3a- en 3b-soort (de 3c-soorten en extended text hebben hem in hun eigen panel). Tests: `ScoringChoice.test.tsx` (choice, text-entry, gap-match, hotspot).

## Bezig
- Niets; alles hieronder is gedraaid.

## Volgende stap
- Eventueel ScoringChoice voor 3a/3b van de eigen sectie "Scoring" naar "Correct answer" verplaatsen (lead: akkoord zoals het is).
- Botsingsachtervoegsel `SCORE_<rid>_<n>` kan op een rid lijken; alleen wijzigen met spec-analist (ADR 0029 section 5).
- Lint-fout buiten mijn pakketten: `packages/qti-model/test/test-session.test.ts:10`.
