## Opdracht
De Citolab-player is de standaardpreview (besluit lead bij ADR 0001, gebruikerstest 2026-12-04
bevinding #3): vlag weg, plaatshouder weg, e2e aangepast. Niet committen.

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
Opgeleverd aan de lead op 2026-12-05, niet gecommit:
- `apps/web/src/shell/Shell.tsx` toont altijd `CitolabPreview`; de vlag `citolabPreview` is weg.
- `PreviewView.tsx` (plaatshouder) is verwijderd; `ResultPanel` staat in `PreviewResult.tsx` en leest
  `doc.preview.given` (`store.ts`, `controller.ts`: `{ given: Record<string, string[]> | null }`).
- `CitolabPreview.tsx`: schrijft de antwoorden naar `doc.preview.given`, heeft de Read aloud-knop en
  zet de focus na Ctrl+F2 op het eerste onderdeel van de vraag.
- E2E aangepast: `citolab-preview.spec.ts` (12 tests), `shell.spec.ts` en
  `interaction-choice.spec.ts` (preview via de player). Deze zijn groen in Chromium en WebKit.
- Gebruikerstest #10: de vergelijkingstabel toont het antwoord in beide kolommen en geen
  `completionStatus` meer; het paneel *Result* toont de uitslag van de poging.
- Patch voor de lead: `/tmp/claude-1000/s/158815333352/scratchpad/patches/ontwerper-c-preview.patch`
  (alleen eigen hunks). In een schone worktree op dc088fb: `tsc` schoon, `preview.test` groen, de
  drie e2e-specs 62 keer groen in Chromium en WebKit.
- `citolab-issues.md` issue 1: de geldige `QTI_CONTEXT`-vorm (met `qti-field-value`) crasht ook.

## Volgende stap
Wachten tot de lead de patch commit. De volledige e2e in de gedeelde werkmap was op 2026-12-05 niet
groen door werk van anderen (o.a. "Key binding table breaks the forbidden list" voor
`insert.template.printed`); opnieuw draaien als de werkmap stil is. Daarna zijn de previewbestanden
van `frontend-editor`. Open: scenario-invoer doorgeven als `contextValues`; `completionStatus`
"incomplete" bij een ongeldig antwoord als mogelijk vijfde Citolab-issue.
