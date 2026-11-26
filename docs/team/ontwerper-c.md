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
- 3b/definitief, **bijna af**:
  - `bron/part1.html`, `part2.js`, `part3.js` + gebouwde `index.html`: alle overnames, herstelpunten
    en beslispunten van ADR 0027 zijn verwerkt (ook de serializerfouten).
  - `bron/test-adr0027.mjs` (nieuw) en de vijf oudere scripts: groen in Chromium en WebKit, 0× focus
    op `body`; axe schoon; 11 XML-bestanden geldig in `validate.mjs` en `validate-xerces.mjs`.
  - `grafisch.md` (bouwspec) is geschreven.

## Bezig
- **3b/definitief, nog onaf:**
  - `kaart.md` ontbreekt. Basis: `3b/variant-c/kaart.md`; bijwerken naar ADR 0027 (geen
    "Decorative only"; leesvolgorde op tab Accessibility; juist punt met `T`; Snap/Zoom; 1–9;
    schaalvinkjes; `match-group` en *Show only when* echt; *Author label* schrijft `tool-name`;
    *Done*; regel-id's in Problems).
  - `bron/README.md` noemt `test-adr0027.mjs` nog niet.
  - In `grafisch.md` §10 staat "63 controles": natellen (`node test-adr0027.mjs chromium | grep -c "^ok"`).
  - Daarna rapporteren aan de lead (wat gedaan, wat bewust niet, spec-paragrafen, hoe getest).

## Volgende stap
1. 3b/definitief: de drie punten onder Bezig, dan rapporteren.
2. 3c variant C (`brief-3c.md`, `spec-brief.md` familie 4, in `3c/variant-c/` met `bron/`).
3. Jury 0b afwachten; bij winst de overname met frontend afstemmen (zie `rationale.md`, "Overnemen
   vraagt drie dingen").
