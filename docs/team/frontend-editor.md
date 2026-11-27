# Overdracht frontend-editor

Bijgewerkt: 2026-11-26.

## Opdracht
Item-documentvlak (vlak.md) en interactie-editors familie 1 en 2 (interacties.md, ADR 0020, 0023, 0026). Commits doet alleen de lead.

## Klaar
- Documentvlak, de negen interactie-soorten met Properties, de verliesfouten (text-entry-mapping blijft behouden; order toont de sleutelvolgorde zonder XML te wijzigen).
- Objectmenu (Shift+F10), Try it per object via de RP-engine (`scoreItem`; preview gelijk), soort wisselen (conversietabel, `ChangeTypeDialog`), vlaggen op het kader, placeholder-waarschuwing, `string-identifier`, Ctrl+G, hoofdmenu-items, contextgroep, galerij-items uitgeschakeld met reden.
- Layoutfixes: schil vult de hoogte, tabkruisje op de tabregel, objecttabje in forced colors, vel volgt page-tokens in donker; focus-recursie ("Maximum call stack") opgelost met een e2e-guard op `pageerror` (`apps/web/e2e/fixtures.ts`).
- `packages/editor/README.md` beschrijft de EDITOR-regels; `EDITOR-GAP-NO-WORD` is voorgesteld als AUTH-regel aan de spec-analist en verdwijnt zodra de catalogus hem heeft.
- Groen op 2026-11-26: eslint, typecheck (editor, web, ui), ui 78, web 54, editor 269, e2e 196 (Chromium en WebKit).

## Bezig
Niets onaf.

## Volgende stap (in volgorde van de lead)
1. Nieuwe stijl (ADR 0031) uit `docs/ontwerpen/00b-visuele-herziening/definitief/overname.md`: tokens.json, tokens.test.ts, overrides naar shell.css en app.css, vaste waarden naar tokens; daarna volledige e2e plus axe in licht, donker en forced colors in beide engines; screenshot van een geselecteerde meerkeuzevraag in licht.
2. ADR 0029: standaard-RP bij meer dan één interactie in `writeItem` (`packages/editor/src/view/itemBridge.ts`): template bij precies één interactie (RESPONSE, niet adaptief, zonder feedback); anders de standaardvorm; adaptief niet aanraken; herkennen bij openen, herschrijven als een vraag erbij komt/verdwijnt of een sleutel verandert, feedbackdeel laten staan; niet herkend: niets aanraken en melden "Scoring is custom; new questions are not added to the score"; MAXSCORE-afleiding en "maximum unknown"; menselijk gescoorde interacties in een eigen outcome met `external-scored="human"`. Voorbeeld: `docs/besluiten/voorbeelden/0029-standaard-rp-meerdere-interacties.xml` (4, 0, 2 punten).
3. ADR 0030 voor de grafische interacties (stap 3b, nog niet gebouwd): select point 1 per interactie ((⌊10⁶/k⌋+1)/10⁶ bij k ≥ 2, `upper-bound="1"`), area mapping alleen pixels, `data-qte-not-drawn` als lijst op de interactie, `data-qte-keep-order` blijft, AUTH-13/14.

## Gebouwd na de stijlronde
- ADR 0029 in `writeItem` (`packages/editor/src/view/scoring.ts`, `syncScoring` met poort: onaangeroerd item blijft byte-gelijk): template, standaardvorm, punten n, marge, bereik, lookup, extern alleen/gemengd; herkennen en bewaren van hintregels (met guard) en afronding; meldingen `EDITOR-SCORING-CHANGED/-CUSTOM/-SPLIT`, `EDITOR-MAX-UNKNOWN/-MISMATCH`, `EDITOR-RANGE-KEY` (zie `packages/editor/README.md`). Hintknoppen, slider-editor en n/marge-UI zijn niet gebouwd.
- Afwerkronde: pakketpaneel toont het onopgeslagen pakket, checkbox-rijen in Properties, selectie = blauw kader (ring alleen bij toetsenbordfocus, geen ring om het vel), Paragraph style als keuzelijst, WebKit-flake opgelost (menu-actie draait na het teruggeven van de focus, `ToolMenuButton`).

## Nog niet gebouwd
- Mediakoppen (stap 3b/overige): `data-qti-media-player-controls|pause-delay|pause-duration|pause-count` (VOCAB-01): controls = lijst uit none/default/play/rewind/captions/audioDescription (none en default alleen), seconden hele getallen, pause-count > 0, leeg = attribuut weglaten, onbekende waarde bewaren met warning, altijd `data-`-vorm.

## Wachten op model-validatie
- AUTH-15 (gap zonder juist woord, warning; graphic gap match valt erbuiten; `required`/`match-min` ontbreekt in de sleutel is AUTH-11 clausule (d), error): zodra model-validatie hem gebouwd heeft, `EDITOR-GAP-NO-WORD` verwijderen uit `packages/editor/src/view/interactions/problems.ts`, de test en `packages/editor/README.md`.

## Bekende beperkingen
- Text entry: Try it voor dropdown/answer box via de RP-engine is door de Try it-fork afgerond; controleer bij nieuwe soorten dat `scoreItem` ze dekt.
- Taal op een tekstselectie (`span_attrs`), "Show as" als eigen F6-regio, echte schermlezertest staan open.
