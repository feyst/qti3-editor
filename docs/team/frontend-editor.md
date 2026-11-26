# Overdracht frontend-editor

Bijgewerkt: 2026-11-26.

## Opdracht
Het item-documentvlak bouwen in `packages/editor` en koppelen aan de Page-weergave in `apps/web`.
Bron: `docs/ontwerpen/02-item-documentvlak/definitief/vlak.md` (met §5 en de bouwregels R1-R8), ADR 0002, 0013, 0016, 0019 en 0022.
Interacties blijven voorlopig een generiek objectkader. Niet committen; dat doet de lead.

## Klaar
- `packages/editor/src/view/`: `createPageEditor`, node-views, blokmodel-keymap, aankondigingen, focus-guard, Show-standen en kantlijn, commando's met weigerreden, plak-plugin, item-brug (`writeItem`, `initialDoc`, `pageProblemsFor`).
- `apps/web/src/shell/`: `pageHost.ts`, `PageView`, `ShowBar`, `PasteBar`, `PageDialogs` (formule en afbeelding), `PageProperties` en Accessibility-tab, `itemModel.ts`, `editorTexts.ts`.
- Opslaan en openen gaan via `serializeItem` en `parseItem`. Problemenlijst en F8 komen uit `validation.validate`.
- Tests groen: editor (158, incl. round-trip van de officiële items via `writeItem` en het plakcorpus), web vitest (27), ui, lint, typecheck. e2e 86 tests groen in Chromium en WebKit (`apps/web/e2e/page.spec.ts` is nieuw).

## Bezig
Niets onaf.

## Volgende stap
- Interactie-editors (ontwerpstap 3): het generieke `interaction`-kader is niet bewerkbaar. Een nieuwe vraag heeft daardoor 1 fout en 3 waarschuwingen die de auteur niet kan oplossen. Mark correct en een correct antwoord zetten ontbreken, dus de preview kan niet scoren.
- `pageHost.refresh` vangt een validatiefout stil af. Dat levert een lege problemenlijst zonder melding op.
- Taal op een tekstselectie (`span_attrs`-mark) is niet gebouwd; de taal komt op het blok.
- Het blokmenu (Shift+F10) opent voorlopig alleen Properties.
- "Show as" zit in het documentgebied, niet als eigen F6-regio.
- `pnpm --filter @qti3-editor/editor generate:classes:check` faalt al sinds vóór dit werk (formattering van `classes.generated.ts`).
- Echte schermlezertest (NVDA, JAWS, VoiceOver) staat nog open bij de opdrachtgever.
