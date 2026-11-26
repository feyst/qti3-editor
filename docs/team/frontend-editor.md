# Overdracht frontend-editor

Bijgewerkt: 2026-11-26.

## Opdracht
1. Klaar en gecommit: het item-documentvlak (`docs/ontwerpen/02-item-documentvlak/definitief/vlak.md`).
2. Klaar, nog niet gecommit: de interactie-editors voor familie 1 en 2 (choice, order, associate, match, gap match, inline choice, hottext, text entry, extended text).
   Bron: `docs/ontwerpen/03-interactie-editors/definitief/interacties.md`, ADR 0020, 0023 en 0026.
Commits doet alleen de lead.

## Klaar
- Fixes van de lead: validatiefout geeft nu "Couldn't check this item" (store `page.checkFailed`, problemenlijst en statusbalk, test `pageHost.test.ts`).
  `generate:classes:check` is groen: het commit-bestand was met prettier geformatteerd, de generator nu ook.
- Interactie-architectuur (`packages/editor/src/view/interactions/`):
  - Registry van kinds (`kind.ts`, `registry.ts`): per soort `create`, `declare`, `summary`, `render`, optioneel `insert`, `readState`, `syncDeclaration`, `chip`.
  - De correcte respons staat als `key` in het document, naast de interactie-XML. `writeItem` (`itemBridge.ts`) zet binding en correct-response in de declaratie, alleen als het object is gewijzigd (zo blijven officiële items lossless).
  - Kind-commando's via `registerCommand` (`make.gap`, `make.dropdown`, ...). Node-views van kinds via `registerNodeView`.
  - Atoom-soorten met invoervelden: choice, order, match, associate (grid.ts), inline choice, text entry en extended text (popover/chip). Gap match en hottext zijn echte schema-nodes (`schema.ts`, `mapping.ts`), met terugval op het generieke `interaction`-atoom als de interactie niet past.
- Properties per soort: `apps/web/src/shell/interactionProps/` (`PANELS` in `index.tsx`), controls in `controls.ts`, teksten in `editorTexts.ts`.
- Tests: editor 213 (incl. round-trip van alle officiële items via `writeItem`, XSD per gebaar), web vitest 47 (UI-tot-XML per control), e2e 140 tests groen in Chromium en WebKit (`interaction-{choice,match,inline,text}.spec.ts`; de preview-score staat terug in `interaction-choice.spec.ts`).

## Bezig
Niets onaf.

## Volgende stap
Niet gebouwd uit `interacties.md`:
- Try it per object (Ctrl+Shift+F2, "Fill in the correct answer"); de preview van het hele item scoort wel.
- Soort wisselen (conversietabel §3, dialoog What/After/Why).
- Objectmenu (Shift+F10: antwoordmenu, woordmenu, objectmenu); de aanroep bestaat, er opent niets.
- Alt+Q-vindbaarheid en contextgroep (Shift+F6) voor Make gap, Make dropdown, Make answer box, Make selectable; Ctrl+G heeft geen KEYMAP-invoer (vraagt sleutels in `packages/ui`).
- Associate heeft geen hoofdmenu-item en geen `insert.associate`-commando (alleen werkbalkmenu en Alt+Q-bron), idem Gap match en Hottext in het hoofdmenu: vraagt i18n-sleutels in `packages/ui`.
- Galerij zonder selectie als uitgeschakeld menu-item met reden eronder (vraagt een hook in `canRunCommand`); nu weigert hij met de reden in de live region.
- Waarschuwing voor de plaatshoudende zin (gap match/hottext), de vlag rechtsboven in het kader, `string-identifier` bij text entry.
- Text entry: een officiële mapping met andere `mapped-value`s of grenzen wordt overschreven (mapped-value 1) zodra de auteur de antwoorden wijzigt.
- Extended text: voetregel (Add scorer instructions, Scoring...) hoort bij latere stappen.
- Ordering: een officieel order-item met een andere sleutelvolgorde dan de documentvolgorde toont de rijen in documentvolgorde; de sleutel verandert pas bij de eerste verplaatsing.

Eerdere open punten: taal op een tekstselectie (`span_attrs`), blokmenu (Shift+F10), "Show as" als eigen F6-regio, echte schermlezertest.

## Opgedragen, nog te bouwen (na de lopende forks)
- ADR 0029 (standaard-RP bij meer dan één interactie) in `writeItem` (`packages/editor/src/view/itemBridge.ts`): template bij precies één interactie (RESPONSE, niet adaptief, zonder feedback); anders de herkenbare standaardvorm; adaptieve items niet aanraken; herkennen bij openen, herschrijven als een vraag erbij komt of verdwijnt of een sleutel verandert, feedbackdeel laten staan; niet-herkend: niets aanraken en melden "Scoring is custom; new questions are not added to the score"; MAXSCORE-afleiding en "maximum unknown"; menselijk gescoorde interacties in een eigen outcome met `external-scored="human"`. Voorbeeld: `docs/besluiten/voorbeelden/0029-standaard-rp-meerdere-interacties.xml` (4, 0 en 2 punten).
- ADR 0030 raakt de grafische interacties (stap 3b, nog niet gebouwd): select point scoort 1 per interactie (k ≥ 2: mapped-value (⌊10⁶/k⌋+1)/10⁶ met 6 decimalen, `upper-bound="1"`), area mapping alleen in pixels, `data-qte-not-drawn` als lijst op de interactie (bij select point en position object), `data-qte-keep-order` blijft bij export; regels AUTH-13 en AUTH-14.
- Try it en preview gebruiken `scoreItem` op basis van de RP-engine (lead: geen eigen scorefunctie); met meerdere vragen een expliciet label.
