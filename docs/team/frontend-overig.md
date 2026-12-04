# Overdracht frontend-overig

Bijgewerkt: 2026-12-04.

## Opdracht
Toegankelijkheid bouwen volgens ADR 0043 (variant B stap 7); eerder 3c en XML-weergave (klaar, gecommit). Ik coördineer drie bouw-agents.

## Klaar
- Stubs en bedrading: `packages/editor/src/a11y/{index,catalogMenu,speechMenu,imageMenu}.ts` (Shift+F10, in `menus.ts`), `apps/web/src/shell/a11y/{CatalogSection,SpeechSection}.tsx` (in `PageAccessibility`).

## Bezig (agents; elk eigen overdracht)
- frontend-a11y-catalog (agentId ab7430a5c0649a40d): catalog, glossary, vertaling, alternatieven, companion materials, Simulate PNP. `docs/team/frontend-a11y-catalog.md`.
- frontend-a11y-speech (af3549c4c88c28e32): data-ssml vorm 2, suppress-tts, Read aloud, "the voice reads" via readAs. `docs/team/frontend-a11y-speech.md`.
- frontend-a11y-check (aa3d5a60fe847023d): alt-tekst, ALT-01, exportblokkade, AUTH-16-fix, ARIA-lijst, check-dock. `docs/team/frontend-a11y-check.md`.
Alle drie na de limiet hervat met de opdracht af te ronden en te rapporteren.

## Volgende stap
Rapporten van de drie ophalen (SendMessage), integratie controleren (lint, typecheck, alle tests, e2e beide engines), aan de lead rapporteren per groen deel.

## Stand 2026-12-04 (avond)
Catalog, speech en check geïntegreerd: web-vitest 170 groen, typecheck en lint groen in editor/web (qti-model-fouten zijn van model-validatie), a11y-e2e (catalog 10, speech 12, check 8) groen in beide engines; try-it faalde alleen door een aangepaste `runCommand` in e2e/helpers.ts (teruggezet naar HEAD).
Open: Simulate PNP, tabel "Alternatives in this item" + "Show only", glossary in prompt/antwoorden van interacties (tekst zit in de xml-attr van een atoom), "the voice reads …" in kantlijn, Ctrl+Alt+Space, export-commando's roepen `controller.guardExport()` aan (export-bouwer).
