# Overdracht ontwerper-a

Stand: 2026-11-27. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
Ontwerpstap **4, scoring**, als variant A in `docs/ontwerpen/04-scoring/variant-a/` (met `bron/`),
volgens `04-scoring/brief.md` en `spec-brief.md`. Stijl ADR 0031. Niet committen; de andere varianten
niet bekijken; richting rapporteren. Klaar, gerapporteerd aan de lead.

## Klaar
- Eerdere stappen (3a definitief, 3b A, 3c A, 0b A, 0b definitief) zijn opgeleverd en gecommit.
- Stap 4, **"The score sheet"**: `index.html`, `kaart.md`, `rationale.md`, `media/map.svg`, `bron/` (zie
  `bron/README.md`).
  - Scoring is een werkmap met de tabbladen Points · Variables · Rules.
  - Formules in Excel-stijl, met Insert function, Function arguments en Evaluate formula.
  - Score-tester op de echte RP-engine van `packages/qti-model`.
- Tests:
  - `build.mjs --check` en `make-sample.mjs --check` slagen.
  - `test.mjs` is groen in Chromium en WebKit: 102 controles en 29 axe-staten per engine, ook donker
    en forced colors. De focus komt nooit op body.
  - De 10 geschreven XML-bestanden zijn geldig in libxml2 en Xerces.
  - Alle vijf items worden verliesvrij teruggeschreven (C14N).
- Drie voorstellen voor ADR 0029 staan in de rationale en de kaart §0:
  - punten per vraag;
  - marge met `qti-equal`;
  - cijferstaart.

## Bezig
Niets onaf.

## Volgende stap
Wachten op de jury van stap 4. Wint A: afwerken in `04-scoring/definitief/` met de overnames, plus een
bouwspec. De drie ADR 0029-voorstellen zijn besloten (commit 58def18); daar is niets meer voor nodig.
