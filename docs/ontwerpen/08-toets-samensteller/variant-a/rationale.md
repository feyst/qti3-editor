# Rationale — stap 8 toets-samensteller, variant A "The test as an outline"

## Voor wie
Een docent die uit losse vragen een toets maakt, zoals hij in Word een document opbouwt uit kopjes en
alinea's. Hij weet wat "kies 3 van 5" en "30 minuten" betekenen, maar niet wat een test part, een
`qti-branch-rule` of outcome processing is. Daarnaast de toetsconstructeur die af en toe zelf een formule wil
schrijven: die vindt de stap 4-werkmap terug op het blad Rules.

## Het idee
**De toets is een overzicht, en elke regel staat op de plek waar hij werkt.**

- Het hoofdvlak is de overzichtsweergave van Word: parts, secties en items als ingesprongen rijen. Kolommen
  vatten samen wat er per rij geldt (selectie en volgorde, pogingen, tijd, punten). Wie een toets van 60 items
  opent, kiest "parts and sections" en ziet acht rijen.
- **Overerving zichtbaar.** In de kolom Attempts staat grijs wat van boven komt, met de bron eronder ("from
  section A"), zwart wat op die rij zelf staat. In Properties begint elk veld met "Same as above: 2 (section
  Section A)". Zo is er geen verwarring over welk niveau wat bepaalt (brief punt 2), zonder een aparte
  "regels per niveau"-matrix.
- **Sprongen als zinnen in het overzicht.** Een branch rule staat als eigen regel onder de sectie, met de zin
  ("If the score of Section A is less than 3, go to the end of the test part"), de formule eronder, en wat hij
  overslaat ("Skips Section B (5 items)"). De dialoog laat dat al zien vóór OK. Het pad door de toets is zo te
  lezen zonder een apart stroomdiagram.
- **Drie bladen, één document.** Outline, Test score en Rules zijn bladen onderaan, zoals in Excel. Test score
  is het formulier voor het gewone geval (som of percentage, gewichten, feedback bij een drempel); Rules is
  dezelfde werkmap en formulenotatie als stap 4 (ADR 0034), met groep F. Zolang de docent het formulier
  gebruikt, schrijft de editor de outcome processing en is Rules alleen-lezen; "Edit rules myself…" draait dat om.
- **Probeer het, met de engine.** Try the test speelt één kandidaat door de toets met een seed: welke items
  getrokken zijn, welke sprongen genomen, de uitkomsten en de feedback zoals de kandidaat hem ziet. Alles komt
  uit `createTestSession` van `packages/qti-model`; het prototype rekent niets zelf.

## Keuzes die de spec raken
- **Sectiescore in een sprong: de standaardvorm van ADR 0037.** De docent kiest "the score of Section A"; de
  editor maakt `SCORE_A` (float, `view="author"`, default 0), zet de NULL-guard vooraan in de outcome
  processing, neemt `weight-identifier` over als de toets gewichten heeft, en ruimt beide op als de laatste
  regel die `SCORE_A` leest verdwijnt. Categorie-scores heten daarom `CATEGORY_<c>`, zodat `SCORE_<x>`
  eenduidig een sectiescore is.
- **EXIT_SECTION** wordt bij een sectie direct in het part niet aangeboden, en bij een geneste sectie heet het
  "the end of section <ouder>" (ADR 0037 §1).
- **Overgeslagen items tellen mee in MAXSCORE** (ADR 0036). Het blad Test score zegt het onder de tabel, en
  Try the test meldt na een sprong hoeveel items werden overgeslagen en toch meetellen ("3 items were skipped by a jump but still count in MAXSCORE").
- **TEST-09**: zet de docent een part met een sprong op punten op "All at the end of the part", dan komt de
  waarschuwing in de problemen; de uitleg staat ook onder het veld Submitting.
- **Item-ref-identifier** (ADR 0015): het identifier van het item, bij een tweede opname een eigen identifier
  en een melding.
- **Lege sectie** mag even in het model (een nieuwe toets begint ermee), TEST-08 staat dan in de problemen.

## Wat het opoffert
- **Geen stroomdiagram.** Wie veel sprongen heeft, ziet het pad als regels in een lijst, niet als pijlen. Voor
  de toetsen uit de brief (een of twee sprongen) is dat genoeg; bij tien sprongen wordt het lezen.
- **Properties is lang.** Alles per niveau staat in één paneel (titel, selectie, "in the section above", tijd,
  zeven sessie-instellingen, regels, "More"). Het is een formulier om door te scrollen, geen overzicht.
- **Twee plekken voor de score.** Het formulier en de werkmap zijn hetzelfde, maar een docent moet snappen dat
  "Edit rules myself…" het formulier uitschakelt.
- **Zeldzame opties zijn een schets**: rubric blocks, CAT, sectiebestanden, test feedback "during", eigen
  variabelen. Ze hebben een vaste plek (kaart.md, en "More at this level" in Properties), maar geen klikpad.

## Bevindingen voor anderen
1. **createTestSession** (model-dev) werkt voor alle zes paden: selectie, volgorde, sprong met EXIT_TESTPART, 2
   pogingen in sectie A, outcome processing met NULL-guard. Het prototype gebruikt alleen `plan`, `position`,
   `submit`, `next`, `decisions`, `outcomes` en `items()`. Voor "wat sloeg deze sprong over" is
   `NavigationResult.skipped` precies goed. `plan.messages` geeft alleen `code` en `params`; voor een zin in de
   UI is een `formatMessage`-variant nodig, zoals bij de validatie.
2. **Playwright-sleeptests** (voor conformance/frontend): `page.dragAndDrop` begint in Chromium de sleep op de
   plek waar de muis het eerst naartoe beweegt, niet waar hij werd ingedrukt. Met een andere sleepbare rij vlak
   bij het doel sleept hij dus de verkeerde. In Chromium daarom met de muis in kleine stappen; in WebKit komt
   alleen `dragAndDrop` bij de HTML5-events. Zie `bron/run8c.mjs`.
3. **Opnieuw tekenen onder een ingedrukte knop** breekt slepen: een rij die bij `focusin` opnieuw wordt
   getekend, is weg voor de sleep begint. Het prototype tekent pas opnieuw bij `pointerup`/`dragend`.

## Getest
`node docs/ontwerpen/08-toets-samensteller/variant-a/bron/test.mjs` draait drie scripts in Chromium en WebKit,
alleen met het toetsenbord (slepen in run8c met de muis):
- `run8a.mjs` paden 1–3 (12 controles), `run8b.mjs` paden 4–6 plus TEST-09 en het opruimen van `SCORE_A`
  (26 controles), `run8c.mjs` de jaartoets van 60 items, "More at this level" en slepen (8 controles);
- focus nooit op body, geen paginafouten, axe (WCAG 2.2 AA-tags) schoon in 10 toestanden per engine;
- de geschreven XML (6 bestanden) geldig in libxml2 en Xerces;
- `node bron/build.mjs --check`: `index.html` komt uit de bronnen.

Spec-paragrafen: info §2.8–2.9, §2.11.2 (groep F), §4.2, §4.4, §5.6, §5.23, §5.98, §5.102, §5.129, §5.157,
§5.159, §7.19, §7.40, §7.48, §7.50; regels TEST-01 t/m TEST-09, EXPR-02, RP-03; ADR 0015, 0021, 0034, 0036, 0037.
