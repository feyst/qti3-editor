# Overdracht ontwerper-c

Stand: 2026-11-26. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
Drie opdrachten van de lead, in deze volgorde; na elke opdracht apart rapporteren, niet committen.
1. **0b visuele herziening, variant C** (voorrang; ADR 0028, brief
   `docs/ontwerpen/00b-visuele-herziening/brief.md`). Op de echte app, opleveren in
   `00b-visuele-herziening/variant-c/`. Bewust eigen richting; richting in drie zinnen rapporteren.
2. **3b afwerken** (variant C won; ADR 0027, `3b/jury.md`) in
   `docs/ontwerpen/03-interactie-editors/3b/definitief/`.
3. **3c variant C** (overige interacties), brief `brief-3c.md`, in `3c/variant-c/` met `bron/`.

## Klaar
- **0b variant C "Inktband"**: compleet in `docs/ontwerpen/00b-visuele-herziening/variant-c/`
  (`tokens.json`, `tokens.css`, `overrides.css`, `index.html`, `rationale.md`, `screenshots/` licht +
  donker + forced colors + `base/`, `bron/` met build-, stijlpagina- en fotoscript). Gerapporteerd
  aan de lead. Twee lay-outfouten in de app gemeld (staan in `rationale.md`).
- 3b/variant-c (prototype, kaart, rationale, bron) — gecommit door de lead.
- **3b/definitief**: compleet (`index.html`, `kaart.md`, `grafisch.md`, `bron/` met zeven testscripts).
  Alle punten van ADR 0027 verwerkt; alle scripts groen in Chromium en WebKit, 0× focus op `body`,
  axe schoon, 11 XML-bestanden geldig in beide validators. Gerapporteerd aan de lead.

## Bezig
- **3c variant C**: nog niet begonnen. Map `docs/ontwerpen/03-interactie-editors/3c/variant-c/` bestaat nog niet.

## Volgende stap
1. 3c variant C: `brief-3c.md` en `spec-brief.md` familie 4 lezen; patroon ADR 0023 + ADR 0027
   (`3b/definitief/grafisch.md`); prototype + `kaart.md` + `rationale.md` + `bron/` in `3c/variant-c/`.
   De bron van 3b/definitief (`part1.html`, `part2.js`, `part3.js`, `build.sh`) is een bruikbare basis
   voor schil, Properties, dialogen, menu's en XML-weergave.
2. Jury 0b afwachten; bij winst de overname met frontend afstemmen (`00b-visuele-herziening/variant-c/rationale.md`).
