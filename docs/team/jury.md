# Overdracht — jury

**Opdracht**: jury stap 5 (feedback) en stap 7 (toegankelijkheid). Briefs:
`docs/ontwerpen/05-feedback/brief.md` en `docs/ontwerpen/07-toegankelijkheid/brief.md`. Alleen
`jury-anon/` beoordelen, niet `variant-*`.

**Klaar**:
- Stap 5: rapport `docs/ontwerpen/05-feedback/jury.md`, spec-oordeel verwerkt.
  - Scores: ontwerp 1 61, ontwerp 2 49, ontwerp 3 52.
  - Winnaar 1, nummer twee 3.
- Stap 7: rapport `docs/ontwerpen/07-toegankelijkheid/jury.md`, spec-oordeel verwerkt.
  - Scores: ontwerp 1 63, ontwerp 2 56, ontwerp 3 64.
  - Winnaar 3, nummer twee 1. Het verschil is één punt.
- Screenshots staan in `<stap>/jury-screenshots/`. Lead geïnformeerd.
- Eerder af: 4, 3b, 0b, 3c.

**Bezig**: niets.

**Volgende stap**: geen.

Hulpmiddelen staan in de scratchpad `j5/` (gaan verloren bij een herstart):
- `serve.mjs`: statische server op 8765, root = repo.
- Chromium met CDP op 9333.
- `run.mjs <n> <stap.js>`: houdt de paginastaat vast tussen de stappen; `STEP=<map>`.
- `cmp.mjs` + `engine.mjs`: de item-sessie, gebundeld met rolldown uit
  `packages/qti-model/src/rp/item-session.ts`.
