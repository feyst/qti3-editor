# Overdracht ontwerper B

## Opdracht
Nu: **toets-samensteller plak 2** (ADR 0046 met aanvulling: sprongen en voorwaarden, Test score, Rules,
Try the test; section-ref als één sprongdoel, "not simulated" bij een adaptieve sectie). Lever als
patch met alleen eigen hunks: `<scratchpad>/patches/ontwerper-b-0046-2.patch`, getest op HEAD in een
eigen worktree. Niet committen.

## Klaar
- **Toets-samensteller plak 1 (ADR 0046)**: gebouwd en groen, gemeld aan de lead (2026-12-05); niet gecommit.
  - Model: `packages/editor/src/test-outline/` (document, outline, edit), export `testOutline`;
    `packages/editor/test/test-outline/outline.test.ts` (15 tests, XSD libxml2).
  - App: `apps/web/src/shell/test/` (state, useTest, TestView, TestProperties, AddQuestionsDialog,
    testDocs, format, texts, test.css); haken in store.ts, Shell.tsx, PropertiesPanel.tsx,
    controller.ts, bindCommands.ts, StartView.tsx, StatusBarView.tsx, editorTexts.ts, editor index.ts
    (gemarkeerd `---- 8 test ----`).
  - E2e `apps/web/e2e/test-outline.spec.ts`: 8/8 in Chromium en WebKit (axe licht, donker, forced;
    opgeslagen toets XSD-geldig in libxml2 en Xerces).
- **Stap 11 variant B "Print Preview en de spellingcontrole, zoals in Word"**: gecommit (afbef97). Daarna: issue 5 (catalog-info) en "Adapter notes" toegevoegd aan `docs/ontwerpen/11-preview-validatie/citolab-issues.md`; bevindingen 3, 6 en 8 in de rationale bijgesteld (2026-12-04).
  - `index.html`, `kaart.md`, `rationale.md`; `bron/` met `README.md`, `build-engine.mjs` (engine.js
    plus player.js = qti-components 9.6.2 CDN, ingepakt), `paths.mjs`, `axe.mjs`.
  - Tests: 86 controles 0 fouten in Chromium en WebKit; axe schoon in 17 toestanden, licht en donker,
    player inbegrepen; 12 opgeslagen items XSD-geldig in libxml2 en Xerces.
  - Bevindingen (rationale): qti-components toont catalog-info, geeft aria-label niet door, end-attempt-knop
    contrast, completionStatus incomplete vs unknown, NULL-score bij map-response, itemXML schudt niet,
    geen modelfunctie voor Lock values, player slikt toetsen.
- **Stap 10 variant B "File › Info, zoals in Word"**: opgeleverd aan de lead (2026-12-04).
  - `index.html`, `kaart.md`, `rationale.md`; `bron/` met `README.md`, `build-engine.mjs`
    (pakketlaag qti-model + zip uit platform), `paths.mjs`, `axe.mjs`.
  - Tests: 73 controles 0 fouten in Chromium en WebKit; axe schoon in 22 toestanden, licht en donker;
    44 uitgepakte XML-bestanden XSD-geldig in libxml2 en Xerces.
  - Bevindingen (rationale): geen `renameFile`/`repoint` in het model; items houden schemaLocation
    3.0.0; geen teksten voor `cp.*`; PKG-04 `params.document` is een titel; inhoudstaal als manifest-LOM
    (ADR 0038 open punt); AfA valt weg bij opslaan.
- **Stap 9 variant B "Gedeelde tekst als koptekst in Word"**: opgeleverd aan de lead (2026-12-04).
  - `index.html`, `kaart.md`, `rationale.md`; `bron/` met `README.md`, `paths.mjs`, `axe.mjs`.
  - Tests: 63 controles 0 fouten in Chromium en WebKit; axe schoon in 15 toestanden, licht en donker;
    XML eindstand (6 items, 2 stimuli, manifest) XSD-geldig in libxml2 en Xerces; problemen uit
    `validatePackage` (beginstand STIM-01, CAT-03, CAT-01+IDREF-01).
  - Bevindingen: CAT-01 en IDREF-01 dubbel op één oorzaak; PKG-03 komt binnen op `imsmanifest.xml`
    i.p.v. bij het item (model-validatie).
- **Stap 8 variant B, correctie**: "TEST-06 (proposal)" heet nu TEST-09 (bron, kaart, rationale,
  README); herbouwd, 53 controles en axe schoon in beide engines. Geen padcontrole raakt TEST-09.
- **Stap 7 variant B "Controleren, zoals in Word"**: opgeleverd en gecommit; jury loopt.
  - `index.html`, `kaart.md`, `rationale.md`; `bron/` met `README.md`, `paths.mjs`, `axe.mjs`.
  - Tests: 41 controles 0 fouten in Chromium en WebKit; axe schoon in 16 toestanden, licht en donker;
    XML XSD-geldig in libxml2 en Xerces; regelcatalogus: ALT-01 op de beginstand, CAT-03-warning op losse items.
  - Bevindingen: regel "taal ontbreekt" bestaat niet (voorstel); suppress-tts op een span rond math.
- **Stap 8 variant B "De toets als overzicht"**: opgeleverd, gecommit; bevindingen 1–2 bij de spec-analist.
  - `index.html`, `kaart.md`, `rationale.md`; `bron/` met `README.md`, `paths.mjs`, `axe.mjs`.
  - Tests: 53 controles 0 fouten in Chromium en WebKit; axe schoon in 13 toestanden, licht en donker;
    XML XSD-geldig in libxml2 en Xerces; regelcatalogus: alleen TEST-08 op de lege beginstand.
  - Bevindingen: overgeslagen vragen tellen mee in OUTCOME_MAXIMUM (vraag voor de spec-analist);
    sprong op punten in een simultaan part (voorstel-warning); voorstel `createTestSession` voor model-dev.
- **Stap 6 variant B "Velden, zoals in Word"**: opgeleverd en gerapporteerd aan de lead.
  - `index.html`, `kaart.md` (elk element, klikbaar of ontwerp), `rationale.md`.
  - `bron/`: onderdelen van `index.html`, `build.sh`, `build-engine.mjs`, `engine-entry.ts`,
    `paths.mjs`, `axe.mjs`, `README.md`.
  - Tests: 33 padcontroles 0 fouten in Chromium en WebKit; axe schoon in 9 toestanden, licht en
    donker, beide engines; XML van 4 toestanden XSD-geldig in libxml2 en Xerces.
  - Bevinding voor de spec-analist: AUTH-02 (lege keuze) slaat onterecht aan op een keuze met alleen
    een `qti-printed-variable`.
- Stap 5 variant B: opgeleverd; wacht op de jury. Voorstel: de herkenningsvorm van de feedbackgroep
  als invulling van ADR 0029 §4.
- Eerdere stappen: 3b (ADR 0027), 3c (ADR 0032), 0b (ADR 0028/0031), 4 (ADR 0034) zijn besloten.

## Bezig
- Plak 2 af en groen; geleverd als `<scratchpad>/patches/ontwerper-b-0046-2.patch` (2026-12-05), niet gecommit.
  - model: `packages/editor/src/test-outline/rules.ts` (setRule op `rp.setPathRule`, eigen formule
    apart), `processing.ts` (Rules-blad), `score.ts` (op `rp.readTestScore`/`writeTestScore`/
    `setItemWeight`); tests `rules.test.ts`, `score.test.ts`.
  - app `apps/web/src/shell/test/`: RuleDialog, RulesSheet, ScoreSheet, TryPanel (F5), tabs in
    TestProperties, bladen in TestView (Ctrl+PageDown/Up), regelrijen.
  - Open bij model-dev: item uit een section-ref telt niet mee in MAXSCORE.

## Volgende stap
- Plak 3 (niet toegewezen): *Edit rules myself…* (outcome processing bewerken; scoring-regels
  generaliseren), tekst van test feedback en rubric in een documenttab, section-ref invoegen/kopiëren,
  adaptive selection instellen.
- **Plak 2 toets-samensteller** (sprongen en voorwaarden, Test score, Rules, Try the test): bouw
  verder op `testOutline` en `useTest`; e2e draaien met `E2E_PORT=4391 E2E_OUT=dist-e2e-testoutline
  npx playwright test e2e/test-outline.spec.ts` vanuit `apps/web`.
- Wachten op de lead of de jury (stap 5 t/m 11).
- **Na een wijziging in stap 11**: als bij stap 10, met `<B>` = `docs/ontwerpen/11-preview-validatie/variant-b/bron`; `build-engine.mjs` schrijft ook `player.js`.
- **Na een wijziging in stap 10**: als bij stap 6, met `<B>` = `docs/ontwerpen/10-pakketten-metadata/variant-b/bron`; eerst `node <B>/build-engine.mjs` als het model veranderde.
- **Na een wijziging in stap 9**: als bij stap 6, met `<B>` = `docs/ontwerpen/09-stimuli-companion/variant-b/bron`.
- **Na een wijziging in stap 7**: `sh <B>/build.sh`, dan `paths.mjs` en `axe.mjs` in beide engines, met `<B>` = `docs/ontwerpen/07-toegankelijkheid/variant-b/bron`.
- **Na een wijziging in stap 8**: als bij stap 6, met `<B>` = `docs/ontwerpen/08-toets-samensteller/variant-b/bron`.
- **Na een wijziging in stap 6** (`<B>` = `docs/ontwerpen/06-template-items/variant-b/bron`):
  bewerk `bron/*`, niet `index.html`; `sh <B>/build.sh`; `node <B>/paths.mjs chromium|webkit` en
  `node <B>/axe.mjs chromium|webkit`; valideer `$OUT/*.xml` met `spec/tools/validate.mjs` en
  `validate-xerces.mjs`.
- **Wint stap 6 variant B**, dan nog uitwerken: template-block/-inline via *Insert › Show only
  when…*, else-if en exit-template in *Rules › Insert rule*, *Show only when…* op de andere
  keuzesoorten (3a/3b), TPL-02 (*from*/*to* met een naam) testen.
