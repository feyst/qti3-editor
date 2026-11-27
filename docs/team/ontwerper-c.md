# ontwerper-c — overdracht

## Opdracht
Ontwerpstap 4 (scoring) als **variant C**, in `docs/ontwerpen/04-scoring/variant-c/` met `bron/`.
Brief: `docs/ontwerpen/04-scoring/brief.md`; leidraad `spec-brief.md` (zelfde map); ADR 0029 met
alle aanvullingen (punten n, marge, bereik, lookup §2.3, adaptief §2a, extern §5), ADR 0014, 0018,
0031 (stijl). Variant A en B niet bekijken. Opleveren: `index.html` (zes paden uit de brief),
`kaart.md`, `rationale.md`, `bron/`. Niet committen. Rapporteren: de richting in drie zinnen.

## Klaar
- 3b variant C, 0b variant C, 3b definitief, 3c variant C, 3c definitief (alle gecommit).
- Stap 4: brief, spec-brief en ADR's gelezen; richting gekozen (hieronder).

## Richting: "Het scoreblad" (the score sheet)
Scoring is een eigen weergave van het document (Page | Score sheet | XML): een blad dat van boven
naar beneden leest als een afschrift. Elke regel is een zin met velden (zoals 3c); rechts staan
kolommen met **voorbeeldleerlingen**: per regel zie je wat er bij die leerling gebeurt en het
lopende saldo van SCORE. De score-tester is dus geen apart scherm maar de kolommen van het blad.
- Laag 1: regels van de standaardvorm (ADR 0029): punten per vraag, deelpunten (mapping-rijen),
  marge, bereik, gebieden.
- Laag 2: sectie "Variables" onder het blad (answers, outcomes, template, context) + Properties.
- Laag 3: "Write my own rules": dezelfde regels worden een bewerkbare boom (treegrid). Een
  expressie is een zin met gaten; elk deel is een token (pijltjes, Enter = kiezer met zoeken op
  gewone naam en QTI-naam, gefilterd op type). Alle 64 expressies komen uit één catalogus
  (`bron/catalog.js`). Gaten = concept: niet naar QTI (ADR 0013/0014). Terug naar standaard kan
  als de regels als standaardvorm herkend worden.

## Bezig
`docs/ontwerpen/04-scoring/variant-c/bron/`: gepland `shell.html` (kopie van
`03-interactie-editors/3c/definitief/bron/shell.html`, aangepast), `catalog.js` (expressies),
`engine.js` (typen + evaluator, ADR 0018), `app.js`, `build.sh`, `test-paths.mjs`,
`test-extra.mjs`. Daarna `index.html`, `kaart.md`, `rationale.md`. Stand: nog niets geschreven.

## Volgende stap
Bouwen in de volgorde catalog → engine → app → tests (Chromium en WebKit, alleen toetsenbord,
axe) → XML valideren met `spec/tools/validate.mjs` en `validate-xerces.mjs` → kaart en rationale
→ overdracht bijwerken → kort rapporteren aan team-lead.
