# Overdracht ontwerper-c

Stand: 2026-11-26, na de jury van 3b. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
Twee opdrachten van de lead, na elkaar; na elke opdracht apart rapporteren, niet committen.
1. **3b afwerken** (variant C heeft gewonnen, ADR 0027, `3b/jury.md`). Opleveren in
   `docs/ontwerpen/03-interactie-editors/3b/definitief/`: `index.html`, `kaart.md`, `grafisch.md`
   (bouwspec voor frontend-dev) en `bron/` (bouw- en testscripts). Alle overnames, herstelpunten en
   beslispunten uit ADR 0027; serializerfouten herstellen; XML geldig in beide validators; testen in
   Chromium en WebKit, ook alleen toetsenbord.
2. **3c variant C** (overige interacties), brief `brief-3c.md`, in `3c/variant-c/` met `bron/`.

## Klaar
- 3b/variant-c (prototype, kaart, rationale, bron) — gecommit door de lead.

## Bezig
- `3b/definitief/bron/part*.js|html` + `index.html`: alle punten van ADR 0027 zijn verwerkt en getest
  (`test-adr0027.mjs` groen in Chromium en WebKit, de andere vijf scripts ook; 11 XML-bestanden
  geldig in beide validators).
- Nog te schrijven: `3b/definitief/kaart.md`, `3b/definitief/grafisch.md`, `bron/README.md` bijwerken.

## Volgende stap
1. `kaart.md` (basis: `3b/variant-c/kaart.md`, bijwerken naar ADR 0027) en `grafisch.md` (bouwspec;
   vorm zoals `definitief/interacties.md` van 3a) schrijven.
2. Rapporteren aan de lead.
3. Dan 3c variant C: `brief-3c.md`, `spec-brief.md` familie 4, in `3c/variant-c/` met `bron/`.
