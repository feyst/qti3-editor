# Overdracht frontend-overig

Bijgewerkt: 2026-11-27.

## Opdracht
Overige interactie-editors (stap 3c): slider, media, drawing, upload, end attempt, custom, PCI, de zin met velden en de scoringskeuze. Brief: `docs/ontwerpen/03-interactie-editors/3c/definitief/overige.md`, ADR 0032 en 0029. Commits doet de lead.

## Klaar
- Gedeeld: `interactions/sentence.ts` (DOM-variant van Trans; één sleutel per zin, `defineSentence`, terugval naar lijst), `scoringModel.ts` (ScoringMode in editorstate `scoring`/`points`), `texts-overige.ts`, `ix-overige.css`, `E2E_PORT`/`E2E_OUT` in playwright.config.ts.
- Slider (fork, klaar): `slider.ts`, `sliderModel.ts`, `interactionProps/slider.tsx`, e2e + tests.
- Media, drawing, upload, end attempt, custom, PCI: forks hebben veel gebouwd (zie `git log 29399f9`), nog te controleren.

- Scoringskeuze (zelf, klaar): `scoring.ts` (modeOf, per vraag human/externalMachine/none + punten, bereikregel uit `state.range`, `readScoringState`), `itemBridge.ts` (state door naar syncScoring, gate op scoringstate), `ScoringChoice.tsx` (Properties, ook extendedText), `scorerRubric.ts` (AUTH-12-blok), `texts-scoring.ts`, tests `test/scoring/choice3c.test.ts` en `ScoringChoice.test.tsx`.

## Bezig
- Forks media/endattempt/pci verder laten afmaken (rate-limit onderbrak ze).
- ScoringChoice staat nog niet in Properties van choice/order/match/associate/gap/hottext/text-entry/inline-choice (3a) en 3b; alleen in 3c-kinds en extendedText.

## Volgende stap
Daarna: volledige lint, typecheck, alle tests en e2e (beide engines), eerlijk rapport aan de lead. Open: EDITOR-id's in packages/editor/README.md bijwerken.
