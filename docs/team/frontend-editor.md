# Overdracht frontend-editor

Bijgewerkt: 2026-12-04 (na spec-punten 0029).

## Opdracht
(1) Stap 3b (grafische interacties) bevestigen met volledige e2e. (2) Scoring-editor bouwen volgens ADR 0034 en `docs/ontwerpen/04-scoring/` (`definitief/scoring.md` is de bouwspec). Commits doet alleen de lead.

## Klaar
- Documentvlak, interactie-editors, 3b, 0029 (`writeItem`/`syncScoring`): zie eerdere stand in git; groen op 2026-11-26.
- **Scoring-editor, onderlaag** (`packages/editor/src/scoring/`, door drie subagents geport uit `04-scoring/definitief/bron/`, 877 editor-tests groen): formuletaal (`functions/formula/check/sentence/texts`), regelmodel op `XmlElement` (`exprXml/rules/paths/outcomes`), trace-run op de RP-engine (`run.ts`), pure regelbewerkingen (`ruleOps.ts`), `session.test.ts` (sessie blijft XSD-geldig). Publiek via `packages/editor/src/index.ts` (`export * from './scoring'`; `ruleRowName`, `RuleRow`, `RuleInsertKind`, `ScoringRule`, `ScoringBranch` zijn hernoemd vanwege botsingen).
- **Scoring-view** (`apps/web/src/shell/scoring/`): view `scoring` (Ctrl+Shift+4, menu View, statusbalk, Item › Scoring…), tabbladen Points/Variables/Rules, laagbalk, Rules-treegrid met toetsen (pijlen, →/←, Home/End, Shift+↑/↓, Alt+Shift+pijlen, Ctrl+Shift+I, Ctrl+Shift+R, Enter/F2, Delete), formulebalk (parse/print/check, concept met reden), Insert function-dialoog (zoeken + "From this item"), "In short", Try scoring (engine met trace; kolommen Now + voorbeeldleerlingen), Variables (nieuw, naam, start, normaal bereik, pass mark, Shown to, MAXSCORE), zinnen in Engels/Nederlands.
- Plumbing: `pageHost.editItem/stepItem` (RP en declaraties buiten de body wijzigen, eigen undo), `createPageEditor.setBaseItem`, controls `scoringview.*` in `controls.ts` (`where: 'scoring'`), Alt+Q vindt ze.
- Tests: `apps/web/e2e/scoring-view.spec.ts` (12 per engine), `scoring/ScoringView.test.tsx` (control-ids en UI-naar-XML), editor-tests.

## Bezig
Lead-lijst gebruikerstest (`docs/ontwerpen/gebruikerstest-2026-12-04.md`): 1 feedbackblok schrijft FEEDBACK zonder declaratie/regel (kritiek), 2 feedback-editor ADR 0042, 3 #7 "Edit rules myself" uitleg+terug, 4 #8 "Highest score: unknown", 5 #10 tegenstrijdige uitslagen preview, 6 #12 "If If", 7 export met errors (ADR 0005/0012). Nog niet begonnen.

Af (spec-punten 0029, zie Klaar): `view/scoring.ts` herkent marge/bereik strikt, schrijft `qti-equal-rounded` voor een enkelvoudige float (decimalen van de sleutel), kent een berekende sleutel (`qti-set-correct-response`, `hasComputedKey`), punten n (`state.points`) en marge (`state.margin`); `readAutoState` leest ze terug bij openen. UI: `apps/web/src/shell/interactionProps/AutoScoring.tsx` (in `ScoringChoice`, modus Automatic), control-ids `scoring.autoPoints`, `scoring.margin.{mode,tolerance,lower,upper}`. Tests: `packages/editor/test/scoring/autorules.test.ts`, `ScoringChoice.test.tsx`. Niet gedaan: e2e voor Points/Margin, `=` tussen floats naar EQUAL (formula.ts), matrix-update door matrix-bijhouder.

## Niet gebouwd (scoring, in volgorde van belang)
1. Points-tab bewerken (nu leesbaar + "Go to the page"; schrijven blijft in Properties, 3c).
2. Overgangen: "Back to standard…" met dialoog, `deviation` (welke rij wijkt af), adaptief + ADAPT-01 met snelle oplossing.
3. Function arguments en Evaluate formula-dialogen; aanvulling (combobox) in de formulebalk; "Make a step of the longest part" (de logica staat in `ruleOps.splitCondition`, geen UI).
4. F8/problemenlijst in de scoring-view (F8 is globaal gebonden aan de pagina-problemen), "Set MAXSCORE to x" bij SCORE > MAXSCORE.
5. Variables: conversietabel-editor, Add a grade…, match table, record-velden.
6. Area mapping met de tekencomponent (spec §13), extern scoren in de view.
7. Dekkingsmatrix: de `scoringview.*`-control-ids staan in `controls.ts`; `spec/coverage/*.json` (uiLocation) moet matrix-bijhouder bijwerken.

## Volgende stap
Per punt hierboven; begin bij 1 of 2. Bij een e2e-run: `E2E_PORT`/`E2E_OUT` eigen waarden, en stop een oude `vite preview` op die poort (anders test je een oude build).

## Bekende beperkingen
- Text entry Try it, taal op tekstselectie, schermlezertest: zie eerdere stand.
- E2E-fouten buiten mijn werk (WIP van anderen): `flags.spec` (AUTH-02 empty-choice is nu warning), editor-tests `a11y/check.test.ts` en `interactions/menus.test.ts` (a11y-menu), lint in `qti-model/test/test-session.test.ts`, typecheck `PageDialogs.tsx` (a11y).
