## Opdracht
ADR 0052 (preview en validatie, variant C "The margin") in de app bouwen, in vier plakken, op de
Citolab-preview. Per plak een patch op HEAD voor de lead; niet zelf committen.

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
Plak 1 is opgeleverd als patch (2026-12-05):
`/tmp/claude-1000/s/158815333352/scratchpad/patches/ontwerper-c-0052-plak1.patch`.
- `apps/web/src/shell/preview/`: `sitting.ts` (scenario + item session van het model, antwoordcontrole
  via `checkResponses`, feedback via `itemFeedbackVisibility`), `SittingProperties.tsx` (rechterpaneel
  *Properties of this sitting*), `WhatHappened.tsx` (de kantlijn), `texts.ts` (`tryView.*`, `pt()`).
- `CitolabPreview.tsx`: de zin boven de vraag, de player, de kantlijn; focus naar de notitie als de
  zitting voorbij is. `doc.preview` is `{ scenario, run, changed }`.
- Toetsen (`packages/ui/src/keys/keymap.ts`): `view.preview` F5 (web: Ctrl+F2), `view.previewSecond`
  Ctrl+F2 op desktop, `view.startAgain` Shift+F5 (niet op het web).
- De naam is *Try it* (werkbalk, menu); `PreviewResult.tsx` en `preview.test.tsx` zijn weg.
- Tests: `preview/sitting.test.ts` (5), `e2e/citolab-preview.spec.ts` (8 tests × 2 engines).

Nog niet in plak 1: *Show solution* en *allow review* doen na de laatste poging nog niets in de player
(de instellingen staan er wel); de eigen melding van de player (`validate(true)`); templatewaarden
trekken/vastzetten, PNP, `view` en taal in het scenario; `withResolvedMedia` van ontwerper-a.

## Volgende stap
Plak 2: de problemenkaartjes in de kantlijn van de pagina (F8 eerst door de errors, focus naar de
volgende melding, fixvolgorde uit `fixesFor`; commit f5a35b9 zet de volgorde in het model). Daarna
plak 3 (Checkup) en 4 (Show hidden ¶; "The voice reads" en het glossariumknopje in overleg met
frontend-overig). De volledige e2e opnieuw draaien als de werkmap stil is.
