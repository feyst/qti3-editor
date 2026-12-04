# Overdracht — jury

**Opdracht**: jury stap 5 (feedback), 7 (toegankelijkheid), 6 (template-items) en 8 (toets-samensteller). Briefs:
`docs/ontwerpen/<stap>/brief.md`. Alleen `jury-anon/` beoordelen, niet `variant-*`.

**Klaar**:
- Stap 5: rapport `docs/ontwerpen/05-feedback/jury.md`, spec-oordeel verwerkt.
  - Scores: ontwerp 1 61, ontwerp 2 49, ontwerp 3 52. Winnaar 1, nummer twee 3.
- Stap 7: rapport `docs/ontwerpen/07-toegankelijkheid/jury.md`, spec-oordeel verwerkt.
  - Scores: ontwerp 1 63, ontwerp 2 56, ontwerp 3 64. Winnaar 3, nummer twee 1.
- Stap 6: rapport `docs/ontwerpen/06-template-items/jury.md`, spec-oordeel verwerkt.
  - Scores: ontwerp 1 60, ontwerp 2 64, ontwerp 3 52. Winnaar 2, nummer twee 1.
  - Alle paden doorgeklikt, XML XSD-geldig (beide validators), engine 300 sessies zonder afwijking.
- Stap 8: rapport `docs/ontwerpen/08-toets-samensteller/jury.md`, spec-oordeel verwerkt, Chromium + WebKit.
  - Scores: ontwerp 1 58, ontwerp 2 67, ontwerp 3 53. Winnaar 2, nummer twee 1.
- Screenshots staan in `<stap>/jury-screenshots/`. Lead geïnformeerd.
- Eerder af: 4, 3b, 0b, 3c.

**Bezig**: niets.

**Volgende stap**: stap 9 (stimuli) zodra de lead meldt dat `docs/ontwerpen/09-stimuli-companion/jury-anon/` klaarstaat; zelfde werkwijze (Chromium + WebKit, spec-oordeel verwerken).

Hulpmiddelen staan in de scratchpad `j5/` (gaan verloren bij een herstart):
- `serve.mjs`: statische server op 8765, root = repo.
- Chromium met CDP op 9333.
- `run.mjs <n> <stap.js>` (Chromium) en `wk.mjs` (WebKit, start elke keer vers): houdt de paginastaat vast tussen de stappen; `STEP=<map>`.
- `cmp.mjs` + `engine.mjs`: de item-sessie, gebundeld met rolldown uit
  `packages/qti-model/src/rp/item-session.ts`; `tpl.mjs` controleert template-items over 300 sessies.
