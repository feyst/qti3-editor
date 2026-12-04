# Stand van het team — 2026-12-04

Commits doet alleen de lead. Elk teamlid houdt `docs/team/<naam>.md` bij. Na een sessieherstart:
WIP committen, teamleden opnieuw spawnen met hun overdrachtsbestand.

Op 2026-11-27 15:03 stopte het hele team tegelijk op de weeklimiet. Alles daarna onaf staat in de
WIP-commit "pause checkpoint" van 2026-11-30; zie per teamlid de sectie Bezig.

## Ontwerp (ADR per besloten stap)
| Stap | Stand |
|---|---|
| 0 / 0b Stijl | Besloten: ADR **0031** (Fluent, Word-blauw); in de app toegepast |
| 1 Schil | ADR 0012/0013, gebouwd |
| 2 Documentvlak | ADR 0019, gebouwd |
| 3a/3b/3c Interacties | ADR 0023/0027/0032; 3a gebouwd, 3b af (e2e-volledig nog te bevestigen, frontend-editor), 3c in aanbouw (frontend-overig) |
| 4 Scoring | ADR 0034, definitief + `scoring.md`; nog te bouwen |
| 5 Feedback | B, C, D binnen; `jury-anon/` klaar; **jury bezig** (was bij pad 4 van ontwerp 1) |
| 6 Template-items | B, C binnen; D (ontwerper-d) in WIP → daarna jury |
| 7 Toegankelijkheid | A, B, C binnen; `jury-anon/` klaar; jury na stap 5 |
| 8 Toets-samensteller | B, C binnen; A (ontwerper-a) in WIP → daarna jury |
| 9 Stimuli | Brief klaar; C binnen; B (ontwerper-b) in WIP; derde variant toe te wijzen |
| 10 Pakketten | Brief klaar; C (ontwerper-c) net gestart |
| 11 Preview/validatie | Spec-brief en UX-brief klaar; varianten na stap 8–10 |

Anonimisering: mapping ontwerp-n → variant staat alleen bij de lead (niet in de repo).

## Bouw
- `packages/qti-model`: model, round-trip, RP/template/outcome-engine, item-sessie, trace,
  validatie (88 regels; nieuw TEST-09, TEST-02 exit-section-at-top, FB-01 via multiple/ordered),
  CP 3.0.1. WIP: `createTestSession` (model-dev, ADR 0036/0037), controle op onbekende attributen
  in `checkSerializable` (model-dev; test liep in time-out).
- `packages/conformance`: ±2.800 tests, outcome-gevallen ADR 0036.
- `packages/editor` + `apps/web`: 3a + 3b gebouwd. WIP: XML-weergave breed en ingesprongen
  (frontend-overig, `prettyXml.ts`), 3c.
- Besluiten sinds 27-11: ADR 0036 (overgeslagen items), 0037 (EXIT_SECTION, SCORE_<sectie>).

## Open taken voor teamleden
- spec-analist: spec-oordeel stap 5/7 aan jury; LANG-voorstel (ontbrekende taal); suppress-tts op
  MathML via span; stimulus links/rechts met qti-layout-*; FB-01-treffer feedbackTest bevestigen.
- model-validatie: dubbele melding STIM-01/TEST-07 (stap 9).

## Openstaand bij de opdrachtgever
- Pushen naar een (privé) GitHub-repo voor CI.
- Echte schermlezertest (`docs/ontwerpen/02-item-documentvlak/schermlezer-spike.md`).
- Echte Word/Google Docs-klembordopnames.
- Vraag 15 en 16 in `docs/specs/07-open-vragen.md`.
