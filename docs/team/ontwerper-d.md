# Overdracht ontwerper-d

## Opdracht
Twee varianten D, in opdracht van de lead (2026-12-04), niet committen:
1. stap 6 template-items: `docs/ontwerpen/06-template-items/variant-d/` (brief.md + spec-brief.md van die stap);
2. stap 9 stimuli en companion materials: `docs/ontwerpen/09-stimuli-companion/variant-d/` (idem), wezenlijk
   anders dan een "koptekst"- en een "header boven de vraag"-benadering.

## Klaar
- **Stap 6, "Draws"**: samenvoegvelden, antwoord als formule, tabel met vijf trekkingen, "shown only when" via
  één lijstvariabele `SHOWN`, Rules-blad. `index.html`, `kaart.md`, `rationale.md`, `bron/README.md`. Groen:
  per engine 122 controles, 36 axe-staten, 16 XML geldig in beide validators, `build.mjs --check` OK.
- **Stap 9, "The sharing sheet"**: kruistabel items × (gedeelde teksten, Calculator, Ruler, Protractor, Other
  material) op pakketniveau; in het item is de gedeelde tekst een gekoppeld object dat je in de bron bewerkt
  (Enter), met de vraag "used by n items" bij de eerste toets en een kopie voor één item als uitweg; plaats per
  item volgens ADR 0015/0040; Problems met reparatie voor STIM-01 en PKG-03. `index.html`, `kaart.md`,
  `rationale.md`, `bron/README.md`. Groen: per engine 122 controles, 40 axe-staten (ook donker en forced
  colors), 138 XML (beide engines) geldig in libxml2 en Xerces, `build.mjs --check` OK.
- Beide opgeleverd aan de lead. Review van spec-analist op stap 9 (ADR 0038 xml:lang niet raden; ADR 0040 punt 4 dock op het kolomelement herkennen; links/rechts is één kolom per item) is verwerkt en getest.

## Bezig
Niets. Geen onaffe bestanden.

## Volgende stap
Wachten op de jury. Open punten van stap 9 voor wie verder gaat (zie `rationale.md`): PKG-01 voor een stylesheet
van een stimulus wijst naar `imsmanifest.xml` in plaats van naar de stimulus (vraag aan model-validatie);
reparatie alleen voor STIM-01 "bestand ontbreekt"; niet gebouwd: lege gedeelde tekst, "unshare",
digital material / calculator-info, kolomfilter bij veel stimuli.
Opnieuw testen: `node docs/ontwerpen/<stap>/variant-d/bron/test.mjs` (± 5 minuten per stap).
