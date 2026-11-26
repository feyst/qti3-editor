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

- **3c variant C "De zin is het formulier"**: compleet in
  `docs/ontwerpen/03-interactie-editors/3c/variant-c/` (`index.html`, `kaart.md`, `rationale.md`,
  `bron/` met `shell.html`, `app.js`, `build.sh`, `test-paths.mjs`, `test-extra.mjs`). Beide scripts
  groen in Chromium en WebKit; axe schoon; 14 XML-bestanden geldig in beide validators.
  Gerapporteerd aan de lead.

## Bezig
Niets onaf.

## Volgende stap
Wachten op de jury's van 0b en 3c.
- 0b gewonnen: overname met frontend afstemmen (`00b-visuele-herziening/variant-c/rationale.md`,
  "Overnemen vraagt drie dingen").
- 3c gewonnen: afwerken in `3c/definitief/` met de overnames, en een bouwspec zoals
  `3b/definitief/grafisch.md`.
- Open beslispunten van 3c staan in `3c/variant-c/rationale.md` ("Waar het afwijkt", punt 3 en 4).
