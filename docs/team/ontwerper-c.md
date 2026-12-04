## Opdracht
Na de Citolab-spike (ADR 0001, 0003): (1) licentie-eindjes in de build, (2) stap 11 C tegen het
huidige model, (3) concept-issues voor Citolab in
`docs/ontwerpen/11-preview-validatie/citolab-issues.md` (niet indienen). Niet committen.

## Klaar
- Stap 11 variant C: `index.html`, `kaart.md`, `rationale.md`, `bron/` (opgeleverd, zie Bezig).
- 3b, 0b, 3b definitief, 3c, 3c definitief, stap 4–10 variant C (opgeleverd; 10 gecommit door de lead).
- Na de spec-check van 2026-12-04 hersteld en getest (nog niet gecommit):
  - stap 10 C: pakkettaal wordt niet meer geraden (ADR 0038); ADR 0041 als besluit in de docs.
  - stap 9 C: links/rechts volgens ADR 0040 (docking-div in de kolom, hele rest van het item body in
    de vraagkolom, breedtes 4/8…8/4 in Properties, terugval links boven / rechts onder); tests
    aangepast aan het model (alleen STIM-01). Beide testscripts groen in Chromium en WebKit, 36
    bestanden geldig met beide validators.

## Richting stap 11: "De kantlijn" (The margin)
Alles wat de editor over een vraag te zeggen heeft staat ernaast, als opmerkingen bij een tekst.
Page-weergave: golflijntjes in de pagina + kaartjes in de kantlijn (XSD, regelcatalogus, "seen while
trying", upgrade), elk met de oplossing als knop, *Show where* en *Why*; F8 loopt de errors af; boven
12 opmerkingen staan dezelfde soort bij elkaar. Try-weergave (F5): de vraag als kandidaat, de
kantlijn is het verslag per poging (antwoord, score, welke feedback wel/niet en waarom, details met
outcomes en trace). Het scenario staat als zin boven de pagina en volledig in Properties. Het pakket
heeft een tab *Checkup* (per soort of per vraag, "Fix all").

## Bezig
Niets. Opgeleverd aan de lead op 2026-12-04, niet gecommit:
- `apps/web/vite.config.ts`: `THIRD-PARTY-NOTICES.txt` gaat naar de echte uitvoermap (ook met
  `--outDir`/`E2E_OUT`) en noemt RequireJS 2.3.8, dat in Citolab gebundeld zit
  (`licenses/bundled/requirejs-2.3.8.txt`, de lijst `BUNDLED` in de config).
- Stap 11 C gebruikt nu `fixesFor`/`applyFix`, `checkResponses`, `lockedTemplateValues` en
  `previewScenarios` uit het model; geen eigen voorstel meer in `bron/engine-entry.ts`. Ook
  `show-feedback` volgens ADR 0033. Beide testscripts groen in beide engines, 84 bestanden geldig.
- `citolab-issues.md`: vier concept-issues met minimale items. De crash komt van een `qti-variable`
  naar een contextvariabele, niet van `qti-custom-operator`; `citolab-spike.md` is daarop verbeterd.
- Stap 10 C: talen in `general/language` alleen op verzoek bij een binnengekomen etiket (ADR 0038),
  AFA-meldingen volgens ADR 0015. Groen in beide engines, 74 bestanden geldig.

## Volgende stap
Wachten op de lead. Open: het WebKit-gedrag bij `max-choices` (issue 2) is alleen in Playwright
gezien en moet iemand in Safari bevestigen; de paragraafnummers in de issues moet de spec-analist
nalopen. Vervolg op de spike: "Wat het de bouw kost" in `citolab-spike.md`.
