# ontwerper-c — overdracht

## Opdracht
Ontwerpstap 4 (scoring) als **variant C**, in `docs/ontwerpen/04-scoring/variant-c/` met `bron/`.
Brief: `docs/ontwerpen/04-scoring/brief.md`; leidraad `spec-brief.md` (zelfde map); ADR 0029 met
alle aanvullingen, ADR 0014, 0018, 0031. Variant A en B niet bekijken. Niet committen.

## Klaar
- 3b variant C, 0b variant C, 3b definitief, 3c variant C, 3c definitief (alle gecommit).
- **Stap 4 variant C "Het scoreblad"** (nog niet gecommit):
  - `index.html`: de zes paden van de brief; standaardlaag, eigen regels, Variables, tester.
  - `kaart.md`: per element, attribuut en expressie waar het zit.
  - `rationale.md`: richting, voor wie, wat het opoffert, wat bewust niet, hoe getest.
  - `bron/`: `shell.html`, `catalog.js` (alle 64 expressies), `engine.js`, `app.js`, `build.sh`,
    `lib.mjs`, `test-paths.mjs`, `test-extra.mjs`, `test-type.mjs`, `README.md`.
  - Getest: alle testscripts groen in Chromium en WebKit (zes paden met alleen het toetsenbord,
    174 aanslagen, focus nooit op body; axe 13 toestanden zonder overtredingen); 18 XML-bestanden
    geldig met `validate.mjs` en `validate-xerces.mjs`.

## Richting in het kort
Scoring is een weergave van het item (Page | Score sheet | XML): een blad dat van boven naar
beneden leest als een afschrift. Elke regel is een zin met velden; rechts staan voorbeeldleerlingen
met per regel wat er gebeurt (de score-tester zit in het blad). "Write my own rules" maakt van
dezelfde regels een bewerkbare boom; een expressie is een zin met gaten, en de kiezer filtert op
soort. Gaten of typefouten = concept, niet naar QTI. Terug naar standaard als de regels als
standaardvorm herkend worden (ADR 0029 §4).

## Bezig
Niets. Geen onaffe bestanden.

## Volgende stap
Wachten op de jury van stap 4. Bekende beperkingen staan in `rationale.md` ("Wat het opoffert",
"Bewust niet gedaan").
