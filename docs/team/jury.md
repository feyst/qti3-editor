# Overdracht — jury

**Opdracht**: jury stap 5 (feedback), daarna stap 7 (toegankelijkheid). Briefs:
`docs/ontwerpen/05-feedback/brief.md`, `docs/ontwerpen/07-toegankelijkheid/brief.md`. Alleen
`jury-anon/` beoordelen, niet `variant-*`.

**Klaar**:
- Stap 5: rapport `docs/ontwerpen/05-feedback/jury.md`, spec-oordeel verwerkt. Ontwerp 1 61,
  ontwerp 2 49, ontwerp 3 52. Winnaar 1, nummer twee 3. Screenshots in `05-feedback/jury-screenshots/`.
  Lead geïnformeerd.
- Eerder af: 4, 3b, 0b, 3c.

**Bezig**: stap 7. `07-toegankelijkheid/jury-anon/spec-oordeel.md` staat er al.

**Volgende stap**: stap 7 doorlopen zoals stap 5.

Hulpmiddelen staan in de scratchpad `j5/` (gaan verloren bij een herstart):
- `serve.mjs`: statische server op 8765, root = repo.
- Chromium met CDP op 9333.
- `run.mjs <n> <stap.js>`: houdt de paginastaat vast tussen de stappen; `STEP=07-toegankelijkheid`.
- `cmp.mjs` + `engine.mjs`: de item-sessie, gebundeld met rolldown uit
  `packages/qti-model/src/rp/item-session.ts`.
