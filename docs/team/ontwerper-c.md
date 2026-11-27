# ontwerper-c — overdracht

## Opdracht
Stap 3c definitief maken volgens ADR 0032 en `docs/ontwerpen/03-interactie-editors/3c/jury.md`,
in `docs/ontwerpen/03-interactie-editors/3c/definitief/`, in de stijl van ADR 0031. Niet
committen; dat doet de lead.

## Klaar
- 3b variant C, 0b variant C, 3b definitief, 3c variant C (alle gecommit door de lead).
- **3c definitief** (nog niet gecommit):
  - `index.html`: alle overnames, herstelpunten en beslispunten van ADR 0032.
  - `kaart.md`: waar elk attribuut en kind-element zit.
  - `overige.md`: bouwspec (de zin en de i18n-sleutels, per interactie, scoringskeuze, ADR 0029
    met bereik en §2a, PCI lossless, per instelling de XML, open punten, afwijkingen, tests).
  - `bron/`: `shell.html`, `app.js`, `build.sh`, `test-paths.mjs`, `test-extra.mjs`, `README.md`.
  - Getest: beide testscripts groen in Chromium en WebKit (alleen toetsenbord: 543 aanslagen,
    focus nooit op body; axe 29 toestanden zonder overtredingen); 22 XML-bestanden geldig met
    `validate.mjs` en `validate-xerces.mjs`.

## Bezig
Niets. Geen onaffe bestanden.

## Volgende stap
Wachten op de lead. Open punten voor anderen staan in `overige.md` §9 (onder meer het
waardebereik van `data-qti-media-player-*` voor de spec-analist).
