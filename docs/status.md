# Stand van het team — 2026-12-04 (limiet bereikt ±16:45; zie git log en docs/team/*.md)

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
| 5 Feedback | Besloten: ADR 0042 |
| 6 Template-items | Besloten: ADR 0045 |
| 7 Toegankelijkheid | Besloten: ADR 0043; bouw loopt (frontend-overig) |
| 8 Toets-samensteller | Besloten: ADR 0046 |
| 9 Stimuli | Besloten: ADR 0050 |
| 10 Pakketten | Besloten: ADR 0051 |
| 11 Preview/validatie | Besloten: ADR 0052 |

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

## Stand bij de pauze (2026-12-07, tot vrijdag)
Main: fac4927. Weeklimiet van de teamleden reset maandag 12:00; de opdrachtgever geeft vrijdag het sein.

Patches en controles bewaard als lokale branches (niet gepusht) en in `.git/wip-patches/`:
- `wip/ontwerper-b-0050-1-3c1b` (pakketblad + FB_n hernoemen, met klassefix `qe-pkgsheet`):
  e2e 547/548 groen (test-outline.spec:134 WebKit, bekende flake); 17 vitest-fouten in
  packages/editor, alle XSD-zware tests onder load. Herhalen op een rustige machine.
- `wip/frontend-editor-7` (#7 Back to standard): 24/30 scoring-view e2e rood
  (toContainText) — echt probleem, terug naar frontend-editor. 9 vitest-fouten (XSD, load).
- `wip/model-pakket-gaps` (vier gaten ADR 0050 + `place`): 4 rood, waarvan
  package-stimulus-gaps `place` mogelijk echt; xsd/rename/test-document/unknown-attributes = load.
- model-validatie: TPL-04, INC-01, STIM-02, AUTH-20 en `expressionType` in de werkmap
  (`.git/wip-patches/model-validatie-rules.tar`), `test/validation` groen; nog te controleren
  en samen met de catalogus te committen.
- frontend-editor-undo.patch (replaceItem één undo-stap): geparkeerd tot replaceItem
  (ontwerper-c) en de template-loop (ontwerper-d) op main staan; omzetten van snapshot naar patch.

Bezig bij de limiet: ontwerper-b (ADR 0050 stap 2, Make-dialoog), frontend-editor (#5),
ontwerper-c (preview plak 2, eigen e2e), ontwerper-d (template plak 2, eigen controle),
model-pakket (matrixgaten + ADR 0051-model), model-dev (ongeteste rp-rijen), frontend-overig
(lijst en etiket ADR 0051).
De werkmap loopt in packages/editor deels achter op main (o.a. itemChildren.ts ontbreekt).
