## Opdracht
Workaround in `packages/preview-citolab` (spike achter de vlag `citolabPreview`, ADR 0001/0003): een
item met contextvariabelen of een niet-gedeclareerde verwijzing laat de Citolab-player niet meer
crashen, met een zichtbare melding. Niet committen.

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
- `packages/preview-citolab/src/adapt.ts` (+ `adapt.test.ts`, 8 tests): `adaptForPlayer(doc, values)`
  past alleen de kopie voor de player aan: `qti-context-declaration` wordt een
  `qti-outcome-declaration` met de waarde van buiten (of de eigen default), `qti-field-value` op
  `QTI_CONTEXT` wordt een variabele `QTI_CONTEXT_<veld>`, een niet-gedeclareerde `qti-variable`
  krijgt een declaratie zonder waarde. Geeft terug wat is aangepast.
- `src/index.ts`: `mountPreviewItem(host, xml, { contextValues })`, `adjustments` op het handvat; de
  toegevoegde variabelen staan niet in `endAttempt().outcomes`.
- `apps/web/src/shell/CitolabPreview.tsx`: melding `[data-player-adjusted]` (`role="note"`), sleutels
  `preview.player.adjusted*` in `packages/ui/src/i18n/locales/en/common.json`.
- `apps/web/e2e/citolab-preview.spec.ts`: item met LEVEL (context) en GHOST (niet gedeclareerd) via
  een pakket op de geheugenschijf; 10 tests groen in Chromium en WebKit.

## Volgende stap
Wachten op de lead. Open: de app heeft nog geen scenario-invoer, dus `CitolabPreview` geeft geen
`contextValues` door en de player krijgt de defaults; zodra het scenario van stap 11 er is, die
waarden doorgeven. Bekende afwijking van de player: NULL `<` 3 is daar waar (spec: NULL). Het
WebKit-gedrag bij `max-choices` moet iemand in Safari bevestigen.
