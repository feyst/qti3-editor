# Stand van het team — 2026-11-26, 16:30

De sessie is herstart; alle teammates zijn opnieuw gestart met een eigen brief. Alle werk tot
dan staat in git (laatste WIP-commit `9217e5b`). Commits doet alleen de lead.

## Klaar (gecommit)
- Ontwerpstap 0 visuele richtlijn (ADR 0005), 1 applicatieschil (ADR 0012/0013), 2 documentvlak
  (ADR 0019), 3a interactiepatroon (ADR 0023). Spec-briefs voor 2–11 en ADR 0006–0011, 0014–0018,
  0020–0022.
- `packages/qti-model`: getypeerd model, lossless parser/serializer (340/340 officiële voorbeelden),
  RP-, template- en outcome-engine met TestEnvironment, validatielaag (regelcatalogus).
- `packages/conformance`: XSD-validators (libxml2 + Xerces), corpus-runner, dekkingstest,
  1500+ RP/template/outcome-gevallen, validatie-baseline.
- `packages/platform` (web Chromium/Firefox/Safari, Tauri, herstel), `packages/ui` + `apps/web`
  (applicatieschil, e2e groen in Chromium + WebKit), `apps/desktop` (Tauri compileert, .deb/.rpm/AppImage).

## Onderhanden (WIP in `9217e5b`)
| Werk | Eigenaar | Stand |
|---|---|---|
| AUTH-01..08 (ADR 0022) in de validatielaag; INC-regels verwijderen | model-validatie | `catalog.test.ts` faalt nog |
| Content packaging `src/cp/` (manifest CP 3.0.1, upgrade, export) | model-dev | `cp.test.ts` + platform-guard falen |
| ADR 0021 in gevallen, baseline-statussen, ADR 0013-test | conformance-tester | bezig |
| Documentvlak in `packages/editor` (vlak.md) | frontend-editor | 125 tests groen, bezig |
| 3a definitief + `interacties.md` | ontwerper-a | bezig in `docs/ontwerpen/03-interactie-editors/definitief/` |
| 3b grafische interacties (3 varianten) | ontwerper-a/-b/-c | B en C bezig; A na 3a-definitief |

## Openstaand bij de opdrachtgever
- Pushen naar een (privé) GitHub-repo — voor CI.
- Echte schermlezertest (scripts in `docs/ontwerpen/02-item-documentvlak/schermlezer-spike.md`).
- Echte Word/Google Docs-klembordopnames (`packages/conformance/clipboard-corpus/`).
- Vraag 15 en 16 in `docs/specs/07-open-vragen.md`.
