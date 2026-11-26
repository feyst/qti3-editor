# Overdracht ontwerper-a

Stand: 2026-11-26. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
Ontwerpstap **3c** (slider, media, drawing, upload, end attempt, custom, PCI) als **variant A**,
binnen ADR 0023 (3a) en ADR 0027 (3b). Brief: `docs/ontwerpen/03-interactie-editors/brief-3c.md`;
volledigheid: `spec-brief.md` familie 4. Werk alleen in `3c/variant-a/` (met `bron/` voor bouw en
tests). Niet in variant B/C kijken. Niet committen. Rapporteer de richting in drie zinnen.

Lessen uit de 3b-jury (mijn variant werd derde op volledigheid): de serializer moet élk attribuut
en kind-element uit familie 4 schrijven, ook de zeldzame; dat wordt getest.

## Klaar
- 3a definitief en 3b variant A, met `bron/`-mappen (zie git). Niets meer open daar.

## Bezig
3c variant A: richting "Elk object zegt wat de editor weet". Plan:
- documenten als tabs: *Plants and light* (slider, audio), *School garden plan* (drawing, upload,
  extern beoordeeld), *Who planted it?* (adaptief, end attempt "Show hint"), en via File › Open een
  bestaande PCI (lossless, met ADR 0010-omzetting van `fallback-configuration`);
- `3c/variant-a/media/` (plattegrond, kort geluid, ondertitel), `bron/shell.html`, `bron/app.js`,
  `bron/build.mjs`, `bron/lib.mjs`, `bron/test.mjs`, `bron/run3c*.mjs`;
- daarna `kaart.md` en `rationale.md`.
Nog niets daarvan is af.

## Volgende stap
Prototype bouwen en testen (beide engines, axe, focus, XSD per document, lossless-diff voor de
PCI), dan kaart en rationale, dan rapport in drie zinnen aan de lead.
