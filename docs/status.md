# Stand van het team — 2026-11-27, 07:30

Commits doet alleen de lead. Elk teamlid houdt `docs/team/<naam>.md` bij. Na een sessieherstart:
WIP committen, teamleden opnieuw spawnen met hun overdrachtsbestand.

## Ontwerp (ADR per besloten stap)
| Stap | Stand |
|---|---|
| 0 / 0b Stijl | Besloten: ADR 0005 → vervangen door **0031** (Fluent, Word-blauw); in de app toegepast |
| 1 Schil | ADR 0012/0013, gebouwd |
| 2 Documentvlak | ADR 0019, gebouwd |
| 3a/3b/3c Interacties | ADR 0023/0027/0032, definitief + bouwspecs; 3a gebouwd, 3b en 3c in aanbouw |
| 4 Scoring | **ADR 0034**, definitief + `scoring.md`; nog te bouwen |
| 5 Feedback | Varianten B, C binnen; variant D (ontwerper-d) bezig → jury |
| 6 Template-items | Varianten B, C binnen; variant D (ontwerper-d) volgt → jury |
| 7 Toegankelijkheid | A en C bezig; derde variant nog toe te wijzen |
| 8 Toets-samensteller | B bezig; A/C/D later |
| 9–11 | Spec-briefs klaar, UX-briefs nog te schrijven |

## Bouw
- `packages/qti-model`: model, round-trip, RP/template/outcome-engine, item-sessie (ADR 0033), trace,
  validatie (87 regels), content packaging (CP 3.0.1). Bezig: printed-variable-opmaak (model-dev).
- `packages/conformance`: ±2.800 tests, sessiegevallen, dekkingsrapport, xmllint-runner (crashvast).
- `packages/editor` + `apps/web`: schil, documenttvlak, 9 interacties uit 3a, objectmenu, soort
  wisselen, Try it (RP-engine), standaard-RP bij meerdere vragen (ADR 0029), nieuwe stijl.
  Bezig: grafische interacties (frontend-editor), overige interacties (frontend-overig).

## Openstaand bij de opdrachtgever
- Pushen naar een (privé) GitHub-repo voor CI.
- Echte schermlezertest (`docs/ontwerpen/02-item-documentvlak/schermlezer-spike.md`).
- Echte Word/Google Docs-klembordopnames.
- Vraag 15 en 16 in `docs/specs/07-open-vragen.md`.
