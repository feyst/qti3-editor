# Overdracht — jury

**Opdracht**: jury stap 5, 7, 6, 8, 9, 10 en 11 (preview en validatie). Briefs:
`docs/ontwerpen/<stap>/brief.md`. Alleen `jury-anon/` beoordelen, niet `variant-*`.

**Klaar**:
- Stap 5: `docs/ontwerpen/05-feedback/jury.md`. Ontwerp 1 61, 2 49, 3 52. Winnaar 1, nummer twee 3.
- Stap 7: `docs/ontwerpen/07-toegankelijkheid/jury.md`. Ontwerp 1 63, 2 56, 3 64. Winnaar 3, nummer twee 1.
- Stap 6: `docs/ontwerpen/06-template-items/jury.md`. Ontwerp 1 60, 2 64, 3 52. Winnaar 2, nummer twee 1.
- Stap 8: `docs/ontwerpen/08-toets-samensteller/jury.md`. Ontwerp 1 58, 2 67, 3 53. Winnaar 2, nummer twee 1.
- Stap 9: `docs/ontwerpen/09-stimuli-companion/jury.md`. Ontwerp 1 62, 2 58, 3 63. Winnaar 3, nummer twee 1.
- Stap 10: `docs/ontwerpen/10-pakketten-metadata/jury.md`, spec-oordeel en auditpunten 7/8 verwerkt,
  Chromium + WebKit, export in beide validators geldig.
  - Ontwerp 1 64, 2 61, 3 46. Winnaar 1, nummer twee 2.
- Stap 11: `docs/ontwerpen/11-preview-validatie/jury.md`, spec-oordeel verwerkt (C1 zelf nagespeeld),
  Chromium + WebKit, exports gevalideerd.
  - Ontwerp 1 54, 2 69, 3 51. Winnaar 2, nummer twee 1.
- Elk rapport is met spec-oordeel; screenshots staan in `<stap>/jury-screenshots/`. Lead geïnformeerd.
- Eerder af: 4, 3b, 0b, 3c.

**Bezig**: niets; wacht op de volgende stap van de lead.

**Volgende stap**: volgende jury-opdracht van de lead afwachten; werkwijze zoals in de rapporten hierboven.

Hulpmiddelen staan in de scratchpad `j5/` (gaan verloren bij een herstart):
- `serve.mjs`: statische server op 8765, root = repo.
- Chromium met CDP op 9333.
- `run.mjs <n> <stap.js>` (Chromium) en `wk.mjs` (WebKit, start elke keer vers): houdt de paginastaat vast tussen de stappen; `STEP=<map>`.
- Stap 10/11: stapbestanden in `j5/t10/`, `j5/t11/`; exports in `j5/x10/`, `j5/x11/o1..o3`.
