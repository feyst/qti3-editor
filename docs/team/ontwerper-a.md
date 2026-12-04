# Overdracht ontwerper-a

Stand: 2026-12-04. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
Dekkingsaanvullingen. Uit de dekkingsaudit werken we punten 1, 2, 4 en 5 uit, met als punt 3 de
custom interaction van ADR 0047. Het zijn kleine aanvullingen op de besloten ontwerpen, in
`docs/ontwerpen/dekkingsaanvullingen/`. Per punt komt er:
- een kaartfragment;
- een toetsenbordpad;
- XSD-geldige XML;
- een klikbaar fragment in de stijl van ADR 0031.

Niet zelf committen.

Eerder opgeleverd en gecommit:
- stap 8 variant A (d0966fa);
- stap 11 variant A (40c316a);
- `docs/ontwerpen/dekkingsaudit.md`.

## Klaar
- `docs/ontwerpen/dekkingsaanvullingen/README.md` bevat per punt het kaartfragment, het pad, de XML en de spec-verwijzingen, plus de bevindingen en wat bewust niet is gedaan.
- `index.html` is gebouwd uit `bron/` (`node bron/build.mjs`; `--check` klopt met de bronnen).
- `xml/` bevat zes referentiebestanden.
- `node bron/test.mjs` is groen in Chromium en WebKit:
  - 33 controles en 11 axe-standen per engine;
  - focus nooit op body;
  - 12 XML-bestanden geldig in libxml2 en Xerces;
  - de samples zijn ook geldig.

## Bezig
- Niets. De oplevering is gemeld aan de lead.

## Volgende stap
- Na het lead-besluit de rijen uit de README in de kaarten van S2, S3c en S4 overnemen.
- De voorgestelde waarschuwingsregel (file-loop tegen interaction-loop) gaat naar de spec-analist voor de catalogus.
- Voor de audit zelf: na de ADR's van stap 8–11 de L-rijen omzetten naar B of —.
