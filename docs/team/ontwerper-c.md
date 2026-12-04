## Opdracht
Ontwerpstap 11 (preview en validatie) als **variant C**, in
`docs/ontwerpen/11-preview-validatie/variant-c/` met `bron/`. Brief en `spec-brief.md` (leidend) in
`docs/ontwerpen/11-preview-validatie/`; ADR 0001, 0005, 0007, 0012, 0014, 0015, 0019, 0031. Engine uit
`packages/qti-model` (`createItemSession`, RP/template, trace, `validate*`). Andere varianten niet
bekijken. Niet committen. Zelfde opleverlat als stap 10 (zes paden met toetsenbord, axe, Chromium +
WebKit, beide validators, `kaart.md`, `rationale.md`, `bron/README.md`).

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
Niets. Stap 11 variant C is opgeleverd aan de lead (2026-12-04), nog niet gecommit; de herstellingen
van stap 9 C en 10 C evenmin.

Stap 11 getest: `test-paths.mjs` (zes paden, alleen toetsenbord) en `test-extra.mjs` (axe op 17
toestanden, licht en donker, plus alles buiten de paden) groen in Chromium en WebKit; 84
XML-bestanden in `bron/out/` geldig met `validate.mjs` en `validate-xerces.mjs`.

## Volgende stap
Wachten op de jury of een nieuwe opdracht van de lead. Bij een vervolg op stap 11: `bron/README.md`
zegt hoe je bouwt en test; de elf bevindingen voor model-dev, validatie en spec-analist staan in
`rationale.md`. Niet in het prototype: de echte qti-components-player (stand-in), toetspreview,
*suspended*, de melding bij een afwijkende player-score, oplossingen voor meer dan elf regels.
