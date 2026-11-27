# ontwerper-c — overdracht

## Opdracht
Ontwerpstap 5 (feedback) als **variant C**, in `docs/ontwerpen/05-feedback/variant-c/` met `bron/`.
Brief: `docs/ontwerpen/05-feedback/brief.md`; leidraad `spec-brief.md` (zelfde map); ADR 0014,
0029, 0033, 0034, 0031. Andere varianten niet bekijken. Niet committen.

## Klaar
- 3b variant C, 0b variant C, 3b definitief, 3c variant C, 3c definitief, stap 4 variant C (alle
  gecommit; stap 4 gewonnen door A, ADR 0034).
- **Stap 5 variant C "Schrijf het waar de leerling het ziet"** (nog niet gecommit):
  - `index.html`: de zes paden van de brief (drie documenten: standaard, eigen regels, één vraag
    met template).
  - `kaart.md`: per element, attribuut en voorwaarde waar het zit en wat de editor schrijft.
  - `rationale.md`: richting, voorstellen voor de regelvorm (ADR 0014 / 0029), wat het opoffert,
    wat bewust niet, hoe getest.
  - `bron/`: `shell.html`, `catalog.js`, `engine.js` (uit stap 4 variant C), `app.js`, `build.sh`,
    `lib.mjs`, `test-paths.mjs`, `test-extra.mjs`, `README.md`.
  - Getest: beide testscripts groen in Chromium en WebKit (zes paden met alleen het toetsenbord,
    140 aanslagen, focus nooit op body; axe 12 toestanden zonder overtredingen); 16 XML-bestanden
    geldig met `validate.mjs` en `validate-xerces.mjs`.

## Richting in het kort
De Show-standen van ADR 0019 als situatiebalk boven het vel; je kiest een situatie, ziet wat die
leerling ziet, en *Insert feedback* maakt feedback voor die situatie. De voorwaarde is een zin met
velden op de feedback; outcome, waarde en regel maakt de editor. Zichtbaarheid komt uit de regels
zelf (evaluator + sessie). Dock-tab met alle feedback; Rules-tab met de groep Feedback; bij eigen
regels "Add a feedback rule…" met een naam in plaats van een identifier.

## Bezig
Niets. Geen onaffe bestanden.

## Volgende stap
Wachten op de jury van stap 5. Open voor de spec-analist: voorstel 4 in `rationale.md`
(feedbackregels binnen "geen hintknop gebruikt" in de vorm van ADR 0029 §2a).
