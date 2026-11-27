# Overdracht ontwerper-d

Stand: 2026-11-27. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
Derde, onafhankelijke variant ("variant D") voor ontwerpstap 5 feedback
(`docs/ontwerpen/05-feedback/brief.md` + `spec-brief.md`) en daarna stap 6 template-items
(`docs/ontwerpen/06-template-items/brief.md`). Per stap `variant-d/` met `index.html`, `kaart.md`,
`rationale.md` en `bron/`. Niet in variant-b/-c kijken. Echte RP-engine en item-sessie, beide
validators, Chromium + WebKit, alleen toetsenbord, focus nooit op body, axe schoon. Niet committen.

## Klaar
- **Stap 5, variant D "Who sees what"** in `docs/ontwerpen/05-feedback/variant-d/`: feedback als voorwaardelijke
  tekst op het vel (Ctrl+Shift+F, Where + When in gewone taal), tabel feedback × voorbeeldleerlingen gevuld door
  `createItemSession`, Show as ◀ ▶, Try it, Rules-groep Feedback, Add a feedback rule bij eigen regels.
  `bron/test.mjs` groen in Chromium en WebKit (4 scripts, ±100 controles per engine, 26 axe-staten), 12 XML geldig in
  libxml2 en Xerces; `build.mjs --check` slaagt. Bevinding FB-01 (catalogus mist de `qti-multiple`-vorm) staat in
  de rationale. Gerapporteerd aan de lead.

## Bezig
Stap 6, variant D: nog niet begonnen. Eerst `docs/ontwerpen/06-template-items/brief.md` en `spec-brief.md` lezen.

## Volgende stap
Stap 6 opzetten in `docs/ontwerpen/06-template-items/variant-d/bron/` op dezelfde manier als stap 5 (build.mjs,
lib.mjs, engine-entry met `runTemplateProcessing`/`createItemSession`, samples, run6*.mjs, test.mjs).
