## Opdracht
Spike voor de echte preview met Citolab `qti-components` (ADR 0001, ADR 0003) in `apps/web` achter
een vlag: één item tekenen, antwoorden terug, score van onze engine ernaast (spec-brief stap 11 open
punt 3). Notitie: `docs/ontwerpen/11-preview-validatie/citolab-spike.md`. Niet committen.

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
- Spike: `packages/preview-citolab/src/index.ts` (+ `css.d.ts`), `apps/web/src/shell/CitolabPreview.tsx`,
  `playerLog.ts`, één regel in `Shell.tsx`, `apps/web/e2e/citolab-preview.spec.ts`, teksten
  `preview.player.*` in `packages/ui/src/i18n/locales/en/common.json`, een blok in `apps/web/src/app.css`,
  `apps/web/package.json` + `pnpm-lock.yaml` (workspace-link). Vlag: `qti3-editor.flag.citolabPreview`.
  E2E groen in Chromium en WebKit (eigen poort: `E2E_PORT=4391 E2E_OUT=dist-e2e-citolab`).
- Stap 10 C na de spec-check: AfA-meldingen volgens ADR 0015 (aanvulling 2026-12-04), elke taal van
  de inhoud in `general/language` (PKG-06), vaste test voor "geen taal" (ADR 0038), volgorde van
  problemen onafhankelijk van het model. Tests groen in beide engines, 74 bestanden geldig.
- Stap 10 C, daarna nog (ADR 0038, aanvulling 2026-12-04): een etiket dat met het pakket binnenkwam
  krijgt de talen van de inhoud pas via de oplossing van PKG-06 (*Add the languages the package uses*)
  of als de auteur de taal instelt; pakkettaal eerst. Getest in beide engines.
- Stap 11 C, na de commit van de lead: `show-feedback` volgens ADR 0033 (aanvulling 2026-12-04) in
  `bron/try.js` en `bron/ui.js`, tests erbij, kaart en rationale bijgewerkt. Beide testscripts groen
  in beide engines, 84 bestanden geldig met beide validators.
- Stap 9 C: ADR 0040 (zie Klaar).

## Volgende stap
Wachten op de lead. Vervolg op de spike: de lijst "Wat het de bouw kost" in `citolab-spike.md`,
bovenaan onze sessie leidend maken (`createItemSession`, templatewaarden en schudvolgorde in de
player zetten). Proefscripts van de spike staan alleen in de scratchpad en zijn niet nodig.
