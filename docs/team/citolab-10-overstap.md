# Overstap naar Citolab 10: onze omwegen voor de player

Stand 24 december 2026, basis c570300 (9.6.2 vastgepind), vergeleken met `@citolab/qti-components`
10.0.0-next.106 (`next`; `latest` is nog 9.6.2). Opgesteld door ontwerper-a, afgestemd met model-dev.
Dit is het ene document voor de overstap. Het vervangt `docs/team/citolab-overstap.md` uit
`model-dev-citolab-10-ready-on-c23317e.patch` (op verzoek van model-dev): zijn checklist staat
hieronder, zijn bewijs per omweg zit in de tabellen. Zijn patch (de code) landt pas met 10.0.0; haal
het oude document dan uit die patch.

## Uitslag per omweg op 10.0.0-next.106 (voorbereide overstap, 26-12)

Besluit van de gebruiker: niet op 10.0.0 wachten, maar overstappen op de nieuwste `next` zodra de rest
af is. De patch `model-validatie-citolab-next106-switch-on-4e8bdf54.patch` doet dat en is nog niet
geland. Hij gaat vóór de checklist hieronder en de kolom "next.106" in de tabellen.

| # | Omweg | Uitslag |
|---|---|---|
| 1, 2 | context-variabele en `QTI_CONTEXT` | blijft |
| 3 | niet-gedeclareerde variabele | blijft (voor de melding aan de auteur) |
| 4 | `object` als afbeelding | blijft (watch 23 open) |
| 5 | modules uit het pakket | blijft (ons beleid) |
| 6 | `sandbox` op de PCI-frame | blijft: de eigen optie `pci-sandbox` vraagt een `qti-item` om het item; het wrappen werkt nog (`pci-sandbox`) |
| 7 | CSP in de PCI-frame | blijft |
| 8 | `qti-catalog-info` weghalen | **weg**; e2e `citolab-preview` "a glossary card is not shown …" |
| 9, 10 | stimulus niet ophalen, zelf plaatsen | blijft |
| 11 | template-waarden | blijft (next.106 vult ook `mi` niet) |
| 12, 13, 14 | namen, slider, rollen | blijft |
| 15 | `end-attempt` opvangen | blijft |
| 16 | poging beëindigen | **aangepast**: alleen de weg van 10 |
| 17, 18, 19, 20 | template processing, renderfouten, `view` | blijft |
| 21 | itemkopie in de toets | **aangepast**: `qc-item-transform` |
| 22 | events van de toets | **aangepast**: alleen `qc-test-*` |
| 23 | uitkomsten van de toets | **aangepast**: alleen `getOutcome()` |
| 24, 25 | onbekend element, Next over een part | blijft |
| 26 | voorwaarden in een niet-lineair part | **weg**, met de kaart `preview.differFreeRules` |
| 27, 29, 30 | eigen plan, outcome processing, `view` op de toets | blijft |
| 28 | eigen klok | blijft (watch 8 open; `qc-test-time-up` gebruiken we niet) |
| 31, 32 | sneltoetsen, stijl van de knop | blijft |
| — | toetsen voor position object (`access.ts`), ruimte onder de stage | **weg**: de speler doet het zelf, maar met vaste Engelse namen ("Place …", "… at x, y") |
| — | namen en meldingen bij slepen en graphic order (`access.ts`) | **aangepast** aan `data-draggable`, `drag-over`, part `chip`, `data-order` |

**Nieuwe omweg (C9):** `areas.ts` `placeAreas` zet de gebieden van graphic associate op hun vorm (de
speler centreert een rechthoek of polygoon op het eerste punt, ook in 9.6.2; in next.106 viel zo een
gebied over de keuzes van de vraag erboven, doordat die hoger zijn geworden). Signaal: watch `C9`;
e2e `walkthrough-graphic` sleept in het midden van de keuze. Wordt `C9` `fixed`, dan kan `areas.ts` weg.

Niet door ons opgelost: vaste Engelse namen in de speler bij position object en bij de lijnen van
graphic associate (concepten C10 en C11).

Ook uit de citolab-issues: 17–21 zijn opgelost (verschiltest en `repro` bijgewerkt).

## Checklist op de dag van 10.0.0 (model-dev)
1. `node packages/preview-citolab/watch/watch.mjs --check-release` meldt een nieuwe `latest` 10.0.0.
2. Zet in `packages/preview-citolab/package.json` de versie van next.106 op `10.0.0`, haal `minimumReleaseAgeExclude` uit `pnpm-workspace.yaml` (of zet 10.0.0 erin als hij nog te jong is), `pnpm install` en werk `pnpm-lock.yaml` bij.
3. `node packages/preview-citolab/watch/watch.mjs --show` (Chromium en WebKit), lees de lijst, werk `docs/ontwerpen/11-preview-validatie/citolab-issues.md` bij en draai met `--update` (schrijft `status.json`, ook `release`). Stand op next.106: 17-21 opgelost; 12, 13, 22, C1, C2 en C3 open. Een issue dat nu opgelost is: de bijbehorende omweg in `adapt.ts` of `template-values.ts` uitzetten (tabel hieronder), met een test.
4. Tests (aangevuld: de omwegen staan in `workarounds.internals.test.ts`): `pnpm --filter @qti3-editor/preview-citolab test` (83, met `native.test.ts` en de engine-diff; nieuwe verschillen in `known-differences*.json` beoordelen), tsc en eslint voor het package, `packages/conformance` `citolab-watch.test.ts`, en e2e in Chromium en WebKit: `citolab-preview`, `citolab-preview-shared`, `test-preview`.
5. Wat de gebruiker merkt: bijna niets. In Try the test blijven de kolommen van Citolab en de onze gelijk; de kolom Citolab geeft geen foutmelding meer bij een NULL-operand of `qti-not` (de verschillen van 17-21 verdwijnen). Nog steeds "This player does not show it" bij feedback na `qti-outcome-maximum` (issue 12), CC2-templates (13) en een rubric met meerdere weergaven (22), tot Citolab ze oplost. Controleer die teksten.
6. Ook: haal de omwegen uit "Wat er bij de overstap weg kan" hieronder weg, elk met een test. De concepten C1-C4, C6 en C8 staan in `externe-meldingen.md`; de gebruiker beslist over indienen.

> **Bijgewerkt 26 december 2026 (spec-analist, op main 55fda11f).** De drie gaten in de bewaking na het snoeien
> van 24-12 zijn dicht:
> - **28, tijdslimieten zonder max-time:** `test-preview.spec.ts` ("no note about them") en
>   `playersDiffer.test.tsx`.
> - **21 en 30, de rubric-blokken in de toets,** en **23 en 29, de kolom Citolab:** de e2e `test-preview.spec.ts`
>   "[info§5.120.2] the rubric blocks and the outcome processing of the test in the Citolab player" (sinds 1ff85e17)
>   controleert met de echte speler welke blokken zichtbaar zijn en wat het totaal is, in beide kolommen.
> - Sinds batch 54 heeft elke omweg een signaaltest (`packages/preview-citolab/src/player-gaps.test.ts`, en
>   `watch/cases.mjs`). Die wordt rood als een nieuwe versie van de speler het probleem oplost.
>
> Alleen 24 (het vangnet voor `qti-outcome-maximum`) heeft geen e2e, zie de rij hieronder. Draai bij de overstap stap 4
> met deze lijst.

## Hoe getest

Getest is met de player alleen in een kale pagina (`cdn/index.js` en `dist/item.css`), Playwright
1.65.1, in Chromium en WebKit, met 9.6.2 en next.106. Het item gaat door `qtiTransformItem()`, net als
in de adapter. Beide engines gaven in elk geval dezelfde uitkomst.

- `/home/mark/qti3-work/ontwerper-a/repro25/` (`run.mjs`, `out-items.json`, `out-tests.json`):
  issues 3, 4, 5, 8, 9 en 12, de stimulus-ref, de end-attempt-knop, de PCI-frame en de
  template-waarden. `pci-dbg.mjs` gaat over de nieuwe optie `pci-sandbox`.
- `/home/mark/qti3-work/ontwerper-a/repro26/` (`run.mjs`, `ax.mjs`): namen, rollen en waarden van
  interacties; `ax.mjs` leest de boom van Chromium via CDP. Let op: Playwright `getByRole` ziet rollen uit
  `ElementInternals` niet; de rollenmeting van `repro25` was daardoor fout en is hier vervangen.
  Ook `test-next` aan het eind van een part. Items XSD-geldig (asi-3.0.1).
- `repro23/` (issue 23, `object`) en `repro24/` (issue 24, pre-condition in een niet-lineair deel).
- `repro-next106` (17–22), zie `citolab-issues.md`, "Stand in 10.0.0-next.106".
- model-dev: `native.test.ts` (jsdom, next.106) en `packages/preview-citolab/watch/` (12, 13,
  17–22, C1–C3).

"Overbodig" betekent hier: de kale player van next.106 doet het zelf goed. "Blijft": hij doet het
nog fout, of de omweg is een keuze van ons (bijvoorbeeld offline werken) en geen fout van Citolab.

## Omwegen

De nummers in de eerste kolom zijn de nummers van deze lijst. Een citolab-issue heet hier altijd
"issue N" (`docs/ontwerpen/11-preview-validatie/citolab-issues.md`).

### Het item (`packages/preview-citolab/src/`)

| # | Omweg (waar) | Wat hij doet | next.106 | Bewaakt door (e2e; unit) |
|---|---|---|---|---|
| 1 | `adapt.ts` stap 1, `context-variable` | Maakt van een `qti-context-declaration` een outcome met de waarde uit Preview settings (issue 1). | **Blijft.** Een kale `qti-variable` naar een context-variabele geeft NULL (model-dev, C1). | `citolab-preview` "values from outside" (`data-player-adjusted` = 2); `adapt.test.ts` |
| 2 | `adapt.ts` stap 2, `context-field` | Maakt van `qti-field-value` op `QTI_CONTEXT` een eigen variabele. | **Blijft.** De speler meldt "reading QTI_CONTEXT" en geeft NULL in een los item (model-dev, C2). | idem; `adapt.test.ts` |
| 3 | `adapt.ts` stap 3, `undeclared-variable` | Declareert een variabele die nergens gedeclareerd is (NULL). | **Voor de speler overbodig**: next.106 gooit geen fout meer (model-dev). Blijft voor de melding aan de auteur (`preview.player.adjustedUndeclared`). Opruimen is een aparte klus. | `citolab-preview` "values from outside" ("does not declare: GHOST", `data-player-adjusted` = 2; rood zonder stap 3); `adapt.test.ts` |
| 4 | `adapt.ts` stap 4, `picture` | Maakt van een `object` als afbeelding van een grafische interactie een `img` (issue 23). | **Blijft.** Geen fout meer, maar de hotspots staan nog niet op hun plek (`repro23`). | e2e `citolab-preview` ("the preview opens at the top …": een `object` met data-adres, want bestanden van het pakket zet de app zelf al om); `workarounds.internals.test.ts` ("… a picture object as img"); `adapt.test.ts` |
| 5 | `adapt.ts` `adaptPci`, `resolveModules` | Wijst de module naar het bestand in het pakket als `data:`-adres en laadt nooit iets van buiten (ADR 0071). | **Blijft**: dit is ons beleid. De speler laadt zelf vanaf `data-base-url`. | `interaction-pci` "a module file is added …", `pci-sandbox`; `adapt.test.ts` |
| 6 | `pciSandbox.ts` `createIframe` | Zet `sandbox="allow-scripts"` op de PCI-frame voordat die in het document komt. | **Kan anders.** next.106 heeft de optie `pci-sandbox` op `qti-item` en `qti-test`. Die werkt alleen als de optie er al is wanneer het item verbindt; achteraf zetten doet niets (`pci-dbg.mjs`). De itempreview zet het item **zonder** `qti-item` neer, dus de optie werkt alleen met een `qti-item` eromheen. | `pci-sandbox` "a module runs, but cannot reach …"; `pciSandbox.test.ts` |
| 7 | `pciSandbox.ts` `generateIframeContent` | Zet een CSP die niets laadt vooraan in het document van de frame. | **Blijft.** next.106 heeft daar geen optie voor; de frame krijgt geen CSP (`repro25`, `cspInSrcdoc: false`). | idem |
| 8 | `index.ts`, `test.ts`: `qti-catalog-info` weghalen | Haalt catalogkaarten weg, omdat de player ze als gewone tekst toont (issue 5). | **Overbodig.** 9.6.2 toont de tekst, next.106 niet, ook zonder `qti-item` (`repro25`). Het weghalen schaadt niet; haal het pas weg met de overstap. | `workarounds.internals.test.ts` "does not show a glossary entry" (itempreview; rood zonder de omweg). De toetspreview (`test.ts`) heeft geen e2e. |
| 9 | `index.ts` `keepOffline` (`qti-assessment-stimulus-ref-connected`, `preventDefault`) | Houdt de player van het netwerk: hij zou de `href` van de stimulus-ref ophalen. | **Blijft** (offline is onze keuze). In next.106 haalt de player nog steeds op, en `preventDefault` houdt het nog steeds tegen (`repro25`). Nieuw in next.106: het event `qc-item-stimulus-place`. | `citolab-preview-shared` |
| 10 | `stimulus.ts` `placeStimuli` | Zet de gedeelde teksten van het pakket in `data-stimulus-idref`, of boven de vraag. | **Blijft** (zie 9). | `citolab-preview-shared`; `stimulus.test.ts` |
| 11 | `template-values.ts` `expandTemplateValues` | Vult `mi`/`ci` (`math-variable`) en `param` (`param-variable`) met de getrokken waarde. | **Blijft.** next.106 vervangt niets, ook `mi` niet (`repro25`; model-dev, C3). | `citolab-preview` "a template value with math-variable or param-variable"; `template-values.test.ts` |
| 12 | `names.ts` `nameInputs` | Geeft het invoerveld in de shadow-root een `aria-label` (de `aria-label` van de auteur of de prompt), en de slider een `aria-label` (issue 3). | **Blijft.** In de toegankelijkheidsboom van Chromium (CDP) hebben de tekstvakken en de slider geen naam, ook niet met `aria-label` of een prompt; in WebKit is geen tekstvak met die naam te vinden (`repro26`). Concept C8. | `workarounds.internals.test.ts` "gives every field and the slider a name" (rood zonder de omweg); e2e `citolab-preview` (naam van de tekstvakken in de browser); `names.test.ts` |
| 13 | `names.ts` `syncSliders` | Schrijft `aria-valuemin/max/now` en, zolang er geen waarde is, `aria-valuetext` "No value" op de slider. | **Blijft.** Chromium geeft de lege slider de waarde 5 (het midden) en een lege `valuetext`, dus "geen waarde" komt niet over (`repro26`, CDP). | idem (rood zonder de omweg); `names.test.ts` |
| 14 | `choice-roles.ts` `exposeChoices` | Zet rol (radio of checkbox), `aria-checked` en de groep met de prompt als naam als attributen. | **Deels nodig.** De player geeft de keuzes al een rol en checked via `ElementInternals` (CDP, beide versies; Playwright-rolqueries zien dat niet, daardoor meldde `repro25` eerst ten onrechte geen rollen). Wat ontbreekt: de naam van de radiogroep, en een groep voor meerdere keuzes (C8). Pijltjes verplaatsen de focus niet (issue 4; geen omweg, geen melding). | `screen-reader-first-use` "the preview offers the choices as radios …" |
| 15 | `index.ts` `onPress` (`end-attempt` in de capture-fase) | Vangt een druk op de end-attempt-knop op, zodat de editor de poging beëindigt (info§5.45). | **Blijft werken**: next.106 stuurt `end-attempt` nog. Nieuw: `qc-item-attempt-ended`. | `walkthrough-adaptive-hints`, `test-preview-rules` (another attempt); `compat.test.ts` |
| 16 | `compat.ts` `endAttemptOn`, `pressEndAttempt` | Beëindigt een poging via `qti-item.endAttempt()` (10) of `processResponse()` (9.x en een los item). | **Blijft voor het losse item**; de 9.x-tak kan weg (model-dev). | `citolab-preview` (pogingen), `walkthrough-adaptive-hints` (nam `interaction-endattempt` op); `compat.test.ts` ("ends an attempt through the player element …"), `endAttempt.test.ts` |
| 17 | `index.ts` `listenForTemplateProcessing` | Wacht op `qti-template-processing-complete` voordat de waarden gelezen worden. | **Blijft werken**: het event komt nog, in beide versies (`repro25`). | `citolab-preview` "a question that draws its values …" |
| 18 | `index.ts`: `updateComplete` van elke interactie | Meldt een interactie die bij het renderen een fout gooit, in plaats van een lege vraag te tonen. | **Blijft** als vangnet. Voor issue 23 gooit next.106 geen fout meer, maar dit vangt ook andere fouten. | `citolab-preview` "a player that breaks while it renders" |
| 19 | `view.ts` `applyView` | Markeert blokken voor `candidate` met `show`, omdat de itempreview geen `qti-item` heeft. | **Blijft**: dit is ons ontwerp (geen `qti-item`) en geen fout van Citolab. Met een `qti-item` eromheen (zie 6) kan het opnieuw bekeken worden. | `workarounds.internals.test.ts` ("Take your time." zichtbaar, scorer-blok verborgen); `view.test.ts` |
| 20 | `view.ts` `narrowViews` | Laat in de kopie `view="candidate tutor"` alleen `candidate` noemen (issue 22). | **Blijft.** next.106 vergelijkt het hele attribuut nog. | item: `workarounds.internals.test.ts` (`view="candidate tutor"`); toets: `test-preview` "the rubric blocks and the outcome processing …" (zie 30); `view.test.ts`, watch 22 |

### De toets (`test.ts`, `compat.ts`, `apps/web/src/shell/test/`, `qti-model` `rp/player-test.ts`)

| # | Omweg (waar) | Wat hij doet | next.106 | Bewaakt door (e2e; unit) |
|---|---|---|---|---|
| 21 | `test.ts` `postLoadTransformCallback` | Bewerkt elke itemkopie in de toets (omwegen 1–4, 8, 20 en het weghalen van stimulus-refs). | **API weg** in 10: wordt `qc-item-transform` (model-dev; zijn patch luistert naar beide). Zonder die fix vielen de rubric-blokken in de toets om. | `test-preview` (de kopie in de speler). `test-preview` "the rubric blocks and the outcome processing …" (een rubric in een item van de toets). |
| 22 | `compat.ts` `listenToTest` (`cito-test-*` en `qc-test-*`) | Luistert naar beide eventfamilies. | **De 9.x-familie kan weg**: next.106 stuurt alleen `qc-test-*` (`repro25`; model-dev). | alle `test-preview*`; `compat.test.ts` |
| 23 | `compat.ts` `readTestOutcomes` (`testContext` en `getOutcome`) | Leest de uitkomsten van de toets. | **De `testContext`-tak kan weg** (model-dev). | `compat.test.ts` ("reads the test outcomes from testContext (9.x)" en "… getOutcome() … (10.0)"). e2e: `test-preview` "the rubric blocks and the outcome processing …" (de kolom Citolab). |
| 24 | `compat.ts` `guardOutcomeProcessing`, `unknownInOutcomeProcessing` | Vangt de fout in de outcome processing van de player op en noemt het element dat hij niet kent (issue 12). | **Blijft.** next.106 gooit nog "i.calculate is not a function" bij `qti-outcome-maximum` en kent het element niet; `MAX` blijft NULL (`repro25`). 10 draait de outcome processing na elk item zelf, dus het vangnet is daar nog nodiger. | `compat.test.ts` ("catches an error of outcome processing the player runs itself …", `unknownInOutcomeProcessing`), `newTestScore.test.ts` (onze kant), watch 12. **Gat in e2e:** `test-default-score` is gesnoeid. |
| 25 | `test.ts` `next()` via `navigateTo` | Gaat met `navigateTo` naar het volgende item, ook over de grens van een test part (issue 9). | **Blijft.** Met niet-lineaire delen gaat Next in 9.6.2 en next.106 binnen een part verder, maar niet over de grens van een part (model-dev, watch-geval 9, Chromium en WebKit). De meting in `repro25` bewees dat niet: in een lineair deel met individuele inlevering staat `test-next` uit tot de vraag is ingeleverd, ook midden in een sectie. | `test-preview-time-up` ("clocks, leaving a part, …"; nam `test-preview-leave-part` op) |
| 26 | `adapt.ts` `dropRulesOfNonlinearParts` | Haalt pre-conditions en branch rules binnen een niet-lineair part uit de kopie, behalve die van het part zelf (issue 24, info§2.8.3). | **Overbodig.** next.106 negeert ze zelf (`repro24`). Ook de kaart `preview.differFreeRules` ("this player would follow them") kan dan weg. | `test-preview-rules` "… a free part without its condition"; `adapt.test.ts` |
| 27 | `rp.resolvedTestForPlayer` + `playerTestXml` | Schrijft het plan van onze sessie uit: `qti-selection` en `qti-ordering` opgelost, section-refs ingevoegd, herhalingen hernoemd, `href` als `blob:`. | **Blijft.** Volgens de release-notes kent 10 `qti-selection` (issue 7), maar dan trekt de player zijn eigen plan en lopen marge en player uit elkaar. Section-refs en `href` uit het pakket kan de player niet laden. | `test-preview` "a question drawn twice …"; `player-test` unit |
| 28 | Klok van de editor (`TestPreview`, `preview.differTimeLimits`) | De editor houdt de tijd bij, sluit vragen en gaat verder; de player volgt (issue 8). | **Blijft.** next.106 stuurt na afloop `qc-test-time-up` en sluit volgens zijn documentatie de itemsessies (`test-time-up`: "those close their items, and the candidate goes on"); verdergaan laat hij aan de host. In de kale pagina stond x er na 3,5 s nog, zonder `disabled` (`repro25`). De tekst "The player does not keep time limits" klopt dan niet meer: pas hem aan bij de overstap, en gebruik het event als controle op onze klok. | `test-preview-time-up` (1 test, nam `test-preview-leave-part` op). De tekst bij tijdslimieten zonder max-time: e2e `test-preview.spec.ts` ("no note about them", info§7.40) en `playersDiffer.test.tsx`. Gedicht. |
| 29 | Outcome processing op verzoek (`outcomes()`) | Roept de outcome processing van de player zelf aan voor de kolom Citolab (issue 11). | **Kan blijven**: in 10 draait de player hem na elk item zelf; een extra aanroep op het eind is onschadelijk. Niet apart getest in een kale pagina; met next.106 waren de e2e van model-dev groen. | `test-preview` "the rubric blocks and the outcome processing …"; unit: `compat.test.ts` |
| 30 | `test.ts`: `narrowViews` op de toets zelf | Zie 20, nu voor de blokken van de toets. | **Blijft** (issue 22). | `test-preview` "the rubric blocks and the outcome processing …" (rood zonder de omweg); unit: `view.test.ts` (`narrowViews`) |

### De app (`apps/web`)

| # | Omweg | next.106 | Bewaakt door |
|---|---|---|---|
| 31 | Sneltoetsen in de capture-fase van `window` (adapter note 4: het tekstveld slikt alle toetsen) | **Niet nagegaan** in next.106. | `citolab-preview` "desktop: F5 …", `keyboard-first-use` |
| 32 | `::part(button)` van de end-attempt-knop in de kleuren van de app (adapter note 2) | Geen fout van Citolab, alleen onze stijl; **niet nagegaan**. | `a11y-sweep` (axe) |

## Welke test wordt rood als Citolab het zelf oplost

Stand 26 december 2026 (model-validatie), basis 8f0e012d. De tests in de tabellen hierboven bewaken
vooral dat een omweg **werkt**; die blijven groen als de player het zelf goed gaat doen. Het signaal
komt uit twee plaatsen, die allebei de kale player zonder adapter draaien:

- **gaps**: `packages/preview-citolab/src/player-gaps.test.ts` (vitest, in `pnpm test`). Rood na een
  update betekent: de player doet dit nu anders.
- **watch N**: geval N in `packages/preview-citolab/watch/cases.mjs` (`watch.mjs`, Chromium en
  WebKit; checklist stap 3). De run eindigt met code 1 en meldt `CHANGED from open`.
- **repro**: `src/engine-diff/repro.test.ts` (vitest).

Nagegaan door gaps en watch ook op next.106 te draaien: de regels met "slaat aan" worden daar rood
of `fixed`.

De tabel hieronder is van vóór de overstap (9.6.2). Na de overstap zijn de gaps-tests van rij 6, 21, 22,
23 en 26 verwijderd; die van rij 7 en 31 blijven.

| # | Omweg | Test die rood wordt | Status |
|---|---|---|---|
| 1 | context-variabele | watch C1 | had al; blijft open op next.106 |
| 2 | `QTI_CONTEXT`-veld | watch C2 | had al; open |
| 3 | niet-gedeclareerde variabele | geen | niet nodig: de stap blijft voor de melding aan de auteur, en ook 9.6.2 gooit er in een kale pagina niet op (`qti-is-null`) |
| 4 | `object` als afbeelding | watch 23 | **toegevoegd**; open. Controle met `img`: `fixed` |
| 5 | modules uit het pakket | geen | niet nodig: ons beleid (ADR 0071) |
| 6 | `sandbox` op de PCI-frame | gaps "it has no pci-sandbox option" | **toegevoegd**; slaat aan |
| 7 | CSP in de PCI-frame | gaps "… has no Content-Security-Policy" | **toegevoegd**; open |
| 8 | `qti-catalog-info` weghalen | watch 5 | had al; slaat aan (`fixed`) |
| 9 | stimulus niet ophalen | geen (watch G-stimulus bewaakt dat de omweg werkt) | niet nodig: onze keuze (offline) |
| 10 | gedeelde teksten plaatsen | geen | niet nodig: volgt uit 9 |
| 11 | template-waarden | watch C3-math, C3-param | had al; open |
| 12 | naam van veld en slider | watch 3-text, 3-slider | had al; open |
| 13 | "geen waarde" op de slider | watch 3-slider-empty (alleen Chromium) | **toegevoegd**; open |
| 14 | rollen en groepsnaam | watch 4-roles | had al; open. Een groep voor meerdere keuzes heeft geen geval |
| 15 | `end-attempt` opvangen | geen | niet nodig: we leunen op gedrag dat werkt; `walkthrough-adaptive-hints` wordt rood als het verdwijnt |
| 16 | poging beëindigen, 9.x-tak | gaps rij 22 (versiefamilie) | **toegevoegd**: als die rood is, kunnen de 9.x-takken weg |
| 17 | wachten op template processing | geen | niet nodig: we leunen op werkend gedrag (`citolab-preview`) |
| 18 | fout bij renderen melden | geen | niet nodig: vangnet voor elke fout |
| 19 | `applyView` | geen | niet nodig: volgt uit ons ontwerp zonder `qti-item` |
| 20 | `view` met meerdere waarden | watch 22, repro (`view-list`) | had al; open |
| 21 | `postLoadTransformCallback` | gaps "a test has testContext and the item copy hook" | **toegevoegd**; slaat aan |
| 22 | `cito-test-*`-events | gaps "it speaks the cito-test events" | **toegevoegd**; slaat aan |
| 23 | `testContext` | gaps "a test has testContext …" | **toegevoegd**; slaat aan |
| 24 | outcome processing met onbekend element | watch 12 | had al; open |
| 25 | Next over de grens van een part | watch 9 | had al; open |
| 26 | voorwaarden in een niet-lineair part | gaps "it applies a pre-condition inside a nonlinear part" | **toegevoegd**; slaat aan |
| 27 | ons eigen plan van de toets | geen | niet nodig: onze keuze (marge en player gelijk) |
| 28 | eigen klok | watch 8, 8-notices | had al; 8-notices slaat aan (`qc-test-time-up`), 8 open |
| 29 | outcome processing op verzoek | geen | niet nodig: de extra aanroep mag blijven |
| 30 | `view` op de toets | watch 22, repro (`view-list`) | had al; open |
| 31 | sneltoetsen in de capture-fase | gaps "a text entry keeps every key to itself" | **toegevoegd**; ook next.106 houdt de toetsen vast |
| 32 | stijl van de end-attempt-knop | geen | niet nodig: alleen onze stijl |

Wordt een test in **gaps** rood: haal de omweg weg die de testnaam noemt, en daarna de test.

## Wat er bij de overstap weg kan

Haal elke omweg weg met een test die zonder de omweg groen blijft, en draai de e2e uit de laatste
kolom in Chromium en WebKit.

1. `dropRulesOfNonlinearParts` en de parse in `test.ts` voor `navigation-mode="nonlinear"` (26),
   met de kaart `preview.differFreeRules`. `test-preview-rules` moet groen blijven: de route in de
   player klopt dan zonder de omweg.
2. Het weghalen van `qti-catalog-info` (8), op drie plaatsen. Voeg eerst een e2e toe die laat zien
   dat de kaarttekst niet in Try it staat; die ontbreekt nu.
3. De 9.x-takken van `compat.ts` (22, 23, en de terugval in 16 voor zover die alleen voor 9.x is)
   en `postLoadTransformCallback` (21). Model-dev heeft dat al in zijn patch.
4. Stap 3 van `adapt.ts` (3) voor de speler. De melding aan de auteur blijft; dat is een keuze
   over UI-tekst.

## Wat blijft, en wat 10 beter maakt

- Blijft door open issues (nummers van de tabellen): 1, 2, 4, 11, 12, 13, 14, 20, 24, 25, 28 en
  30, plus de CC2-omweg in de verschiltest (citolab-issue 13).
- Blijft door onze eigen keuzes: 5, 7, 9, 10, 15, 17, 18, 19 en 27.
- Nieuw in 10 en bruikbaar:
  - `pci-sandbox` op `qti-item`/`qti-test` in plaats van het wrappen van `createIframe` (6). Daarvoor
    moet de itempreview een `qti-item` om het item zetten, en de optie moet er zijn voordat het item
    verbindt. Dan kan ook `applyView` (19) waarschijnlijk weg.
  - `qc-test-time-up` (28), om onze klok te controleren.
  - `qc-item-stimulus-place` (9) en `qc-item-attempt-ended` (15) als nettere haken.

## Bewaking van de gaten

In de eerste versie van deze lijst hadden drie omwegen geen e2e. Nu wel:

- 8 (catalog), 12 en 13 (namen, slider): `packages/preview-citolab/src/workarounds.internals.test.ts` (lege rijen: e2e `citolab-preview`). Elke test
  is rood zonder zijn omweg (mutant in `index.ts`, `nameInputs` en `syncSliders`, Chromium).
- 3 (melding niet-gedeclareerde variabele) had al een e2e: `citolab-preview` "values from outside" is
  rood zonder stap 3 (`data-player-adjusted` 1 in plaats van 2).

De gevallen voor 3, 5, 8, 9 en de stimulus-ref (`repro25`, `repro26`) zijn als voorstel naar
model-dev gestuurd voor `packages/preview-citolab/watch/cases.mjs`.

Na het snoeien van de e2e (24-12) zitten drie omwegen in vitest:

- 21 en 30 (rubric in de toets): `preview-citolab/src/test.test.ts`, met een nagebootste `qti-test`.
- 23, 24 en 29 (kolom Citolab van een toets): hetzelfde bestand, en
  `apps/web/src/shell/test/outcomesColumn.test.tsx`.
- 28 (tekst bij tijdslimieten zonder `max-time`): `apps/web/src/shell/test/playersDiffer.test.tsx`.

Sinds 26-12 draait `test-preview` "the rubric blocks and the outcome processing …" 20, 21, 23, 29 en 30 ook
weer met de echte player (Chromium). 24 en 28 hebben alleen vitest.

Deze draaien niet met de echte player: bij de overstap bewaken `test-preview*` en de watch dat.

## Niet nagegaan

- 32 in next.106 (31: zie "Welke test wordt rood").
- De verschiltest en de e2e zelf met next.106. Model-dev heeft die gedraaid: `citolab-preview`,
  `test-preview` en `preview-rubric-view` waren groen in Chromium en WebKit.
- `max-choices` (issue 2): we hebben daar geen omweg voor. next.106 heeft een nieuwe optie
  `disable-at-max-choices` op `qti-item`/`qti-test`. Die heb ik niet getest.
- De ArrowDown-meting van issue 4 kijkt alleen of `document.activeElement` verandert. De focus in
  de shadow-root is niet bekeken.
