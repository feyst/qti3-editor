# 0067 — Tool-name en tool-version bij de QTI 2.x-import: de app noemt zich als het item labels heeft

Datum: 2026-12-23 · Status: aanvaard (lead, 2026-12-23, op het spec-oordeel van de spec-analist). Vult aan:
ADR 0063 (QTI 2.x-import), regel LABEL-01.

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig; gebouwd in `packages/qti-import`. Zie `docs/team/adr-audit-2026-12-26.md`.

## Vraag
Het 2.x-item `media_coords.xml` gebruikt `label` op inhoudselementen maar heeft geen `toolName`. De omzetting gaf
een 3.0-item met label zonder `tool-name`/`tool-version`; LABEL-01 (error) blokkeert dan de export. Moet de omzetter
ze zetten, en met welke waarde?

## Wat de spec zegt
- info§5.15.5, §5.16.5 tot §5.21.5, §5.79.4: `label` is "application specific data" van auteursprogramma's; als een
  item labels gebruikt, moeten de bijbehorende toolName en toolVersion ook gegeven worden (geen uitzondering).
  `label` van een printed-variable (§7.30.4) valt erbuiten.
- info§4.1.5: `tool-name` laat de tool die het item maakt zich bekendmaken, zodat anderen de labels kunnen duiden;
  §4.1.6: `tool-version` hoort bij `tool-name`.
- De spec zwijgt over de waarde. Het officiële 3.0-voorbeeld `media_coords.xml` heeft dezelfde fout.

## Besluit
1. Heeft het 2.x-item `toolName`/`toolVersion`, dan kopieert de omzetter die ongewijzigd (zoals al gebeurde).
2. Ontbreekt `toolName` en gebruikt het geconverteerde item `label` in de itembody (zelfde definitie als LABEL-01: niet
   op `qti-printed-variable` of `track`), dan zet de omzetter `tool-name` en `tool-version` op de naam en versie van
   de app. Die komen uit de build (`productName` en `version` van `tauri.conf.json`, via vite `define`
   `__APP_TOOL__`), niet uit de omzetter. `ConvertOptions.tool` draagt ze; zonder die optie zet de omzetter niets.
3. Zonder labels zet de omzetter niets.
4. Eén bron voor naam en versie (lead, 2026-12-23): een nieuw item, een nieuwe toets en de import lezen ze alle drie
   uit `appTool()` (`apps/web/src/shell/appTool.ts`). De "0.0.0" die `emptyAttrs` tot nu toe schreef was een verzonnen
   versie en is weg; een build zonder `__APP_TOOL__` geeft een fout in plaats van een verzonnen waarde.
5. LABEL-01 blijft een error: een item dat de docent zelf met labels maakt moet de tool ook noemen.

## Gevolgen
- De omzetter maakt het 3.0-item, dus valt hij onder "de tool die het item maakt" (lezing van de spec-analist, niet
  letterlijk uit de spec). Wat de labels oorspronkelijk betekenden blijft onbekend; dat is een bewuste keuze.
- Tests: `packages/qti-import/test/tool-name.test.ts`, `apps/web/src/shell/import/import.test.ts`.
