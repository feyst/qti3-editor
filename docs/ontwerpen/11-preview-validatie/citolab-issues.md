# Concept-issues voor Citolab `qti-components`

Datum: 2026-12-04, aangevuld 2026-12-19 (issues 7–12, `qti-test`; issues 13–19, response processing; stand in 10.0.0-next.97; issue 22 op 2026-12-22, stand in next.99; stand in next.106 op 2026-12-23) · **Niet ingediend.** De opdrachtgever beslist of en hoe we dit melden.

Gevonden tijdens de spike ([citolab-spike.md](citolab-spike.md)) met `@citolab/qti-components`
**9.6.2** (`cdn/index.js` en `dist/item.css`), in Playwright 1.65.1 met Chromium 159 en WebKit 27.2.
Elk item hieronder is zo klein mogelijk en is zo uitgevoerd:

```js
host.appendChild(qtiTransformItem().parse(xml).htmlDoc());
const item = host.querySelector('qti-assessment-item');
```

De teksten van de issues staan in het Engels, omdat ze voor de GitHub-repo van Citolab bedoeld zijn.
De items hebben alle dezelfde kop; die staat één keer onderaan.

**Wat we zeker weten en wat niet**

| # | Onderwerp | Zekerheid | Grond voor "expected" (spec-analist) | Stand in 10.0.0-next.97 |
|---|---|---|---|---|
| 1 | `qti-variable` naar een contextvariabele of een niet-gedeclareerde variabele laat `processResponse()` crashen | zeker, beide engines | **spec** voor `QTI_CONTEXT` (MUST NOT); spec, maar vaag, voor de default van een contextvariabele; **geen spec** voor een niet-gedeclareerde variabele (dat item is zelf ongeldig) | niet nagegaan |
| 2 | `max-choices` wordt in Chromium niet afgedwongen; in WebKit verdwijnen eerdere keuzes | Chromium zeker; WebKit alleen in Playwright gezien, nog niet in Safari zelf | **spec** voor WebKit (een keuze binnen het maximum mag niet verdwijnen); de spec **laat open** of een keuze boven het maximum geweigerd of gemeld wordt | niet nagegaan |
| 3 | Tekstinvoer heeft geen toegankelijke naam | zeker, beide engines | **spec** (Implementation Guide, SHOULD): `aria-label`/`aria-labelledby` zijn toegestaan en horen in de presentatie te komen. Onze eerdere bewering "geen `aria-label` in het schema" was **fout** | niet nagegaan |
| 4 | Pijltjestoetsen doen niets in een radiogroep | zeker, beide engines | **geen spec-eis** en geen WCAG-fout; alleen WAI-ARIA APG (niet-normatief) | niet nagegaan |
| 5 | `qti-catalog-info` verschijnt als gewone tekst onder de vraag | zeker, beide engines (ontwerper B, 2026-12-04) | **spec** (Implementation Guide, beschrijvend): catalog-inhoud is "dormant" en wordt alleen getoond op grond van de PNP (`impl§3.7.10`, `§3.1.1.9`) | opgelost volgens de release-notes; nog niet door ons getest |
| 6 | `completionStatus` wordt na `processResponse()` door de player gezet: `completed`, of `incomplete` bij een ongeldig antwoord | zeker, beide engines (spec-analist, 2026-12-04) | **spec**: de waarde blijft `unknown`, tenzij de response processing hem zet (`info§2.2.2.3`) | niet nagegaan |
| 7 | `qti-test`: `qti-selection` wordt genegeerd | zeker, beide engines (ontwerper-a, 2026-12-19) | **spec**: `select` kiest het aantal kinderen dat de kandidaat krijgt (`info§7.37`) | opgelost volgens de release-notes; nog niet door ons getest |
| 8 | `qti-test`: `qti-time-limits` wordt genegeerd | zeker, beide engines | **spec**: `max-time` wordt afgedwongen door de delivery engine (`info§7.40`); de spec laat open hoe dat getoond wordt | opgelost volgens de release-notes; nog niet door ons getest |
| 9 | `qti-test`: `test-next` staat uit op het laatste item van een test part | zeker, beide engines | **geen spec-eis**; de spec kent de knop niet, wel dat een toets meer parts heeft (`info§7.39`) | niet nagegaan |
| 10 | `qti-test`: `navigateTo` gaat vanuit een niet-lineair part terug een lineair part in | zeker, beide engines | **spec**: in een lineair part kan de kandidaat niet terug (`info§7.39`, navigation-mode) | opgelost volgens de release-notes; nog niet door ons getest |
| 11 | `qti-test`: aan het eind geen outcome processing en geen eindscherm | zeker, beide engines | **spec laat open** wanneer outcome processing draait; `info§2.2.3` noemt het einde van de toets | opgelost volgens de release-notes; nog niet door ons getest |
| 12 | `qti-test`: `qti-outcome-maximum` bestaat niet; outcome processing stopt met "e.calculate is not a function" | zeker, Chromium (e2e `test-default-score`) | **spec**: `qti-outcome-maximum` is een expressie van outcome processing (`info§5.149`, na te lopen door de spec-analist) | **open** (build gelezen) |
| 13 | Response processing: een template-URI uit de standaardset anders dan `match_correct`, `map_response` en `map_response_point` (zoals `CC2_match`) doet niets | zeker, beide engines (model-dev met de verschiltest; spec-analist minimaal, 2026-12-19) | **spec, maar geen MUST**: `info§2.5.1` noemt zes standaardtemplates, waaronder de drie CC2-templates; `info§4.6.1` zegt dat de template-URI "may be used" | **open** (verschiltest) |
| 14 | `qti-multiple` zet een NULL-waarde als `[object Object]` in de container | zeker, beide engines | **spec**: NULL-subexpressies worden genegeerd (`info§2.11.3.8`); een lege container is NULL (`info§2.2.2`) | **opgelost** (verschiltest) |
| 15 | `qti-multiple` vlakt een container niet af | zeker, beide engines | **spec**: "containers cannot contain other containers" (`info§2.11.3.8`) | **opgelost** (verschiltest) |
| 16 | `qti-response-if` met een booleaanse variabele `false` voert de regels uit | zeker, beide engines | **spec**: alleen bij `true` worden de regels uitgevoerd (`info§5.117`) | **opgelost** (verschiltest) |
| 17 | `processResponse()` crasht bij `qti-string-match` met een NULL-operand | zeker, beide engines | **spec**: het resultaat is NULL (`info§2.11.3.45`) | **open** (verschiltest; ook minimaal item, next.97 in jsdom, 2026-12-19) |
| 18 | `processResponse()` crasht bij `qti-correct` zonder correct response | zeker, beide engines | **spec**: `qti-correct` geeft dan NULL (`info§2.11.1.4`) | **open** (verschiltest) |
| 19 | `qti-not` van NULL geeft `true` | zeker, beide engines, 9.6.2 en next.97 (spec-analist, 2026-12-19) | **spec**: `qti-not` van NULL is NULL (`info§2.11.3.35`); een NULL-voorwaarde slaat de `qti-response-if` over (`info§5.117`) | **open** (minimaal item) |
| 20 | `processResponse()` crasht bij `qti-match` met een NULL tweede operand (en geeft `false` bij NULL als eerste) | zeker, 9.6.2 in jsdom; next.97 in jsdom (model-dev, 2026-12-19) | **spec**: een NULL-operand geeft NULL (`info§2.11.3.28`) | **open** (minimaal item, `repro/null-operand.json`) |
| 21 | `qti-not` van de boolean `false` geeft `false` (ook `qti-not(qti-base-value false)`) | zeker, 9.6.2 en next.97 in jsdom (model-dev, 2026-12-19) | **spec**: logische negatie (`info§2.11.3.35`) | **open** (minimaal item, `repro/not-boolean-false.json`) |
| 22 | Een blok met `view="candidate tutor"` blijft verborgen voor een kandidaat; `view` wordt als geheel vergeleken | zeker, 9.6.2 en next.99, Chromium en WebKit, in een kale pagina (ontwerper-a, 2026-12-22) | **spec**: `view` is een lijst (`info§5.120.2`, `§5.160.1`) | **open** in next.99 (minimaal item, `repro/view-list.json`) |
| 23 | Een grafische interactie met de afbeelding als `object` gooit een fout; de gebieden of het te slepen object verschijnen niet | zeker, 9.6.2 en next.106, Chromium en WebKit, in een kale pagina (ontwerper-a, 2026-12-24) | **spec**: de afbeelding is `object`, `img` of `picture` (XSD `HotspotInteractionDType`; info 3.0.1 §5.68.5, `object` deprecated) | **open**: geen fout meer, maar de gebieden staan nog niet op hun plek (kale pagina) |
| 24 | Een `qti-pre-condition` in een nonlineair testdeel wordt toegepast als de leerling dat deel binnenkomt vanuit het deel ervoor: de sectie wordt overgeslagen, of de toets eindigt | zeker in 9.6.2, Chromium en WebKit, in een kale pagina (ontwerper-a, 2026-12-24); **opgelost in next.106** | **spec**: in nonlinear mode worden pre-conditions en branch rules genegeerd (`info§2.8.3`; sectie `§4.2.9`, item-ref `§5.6.8`) | **omweg**: `dropRulesOfNonlinearParts` haalt ze uit de playerkopie |

Eerder stond in de spike-notitie dat `qti-custom-operator` de crash van punt 1 veroorzaakte. Dat was
fout: een custom operator zonder geregistreerde implementatie geeft een lege waarde en een
waarschuwing in de console, en dat is goed gedrag. Daar is geen issue voor.

**Stand in 10.0.0-next.97** (2026-12-19). Ontwerper-a heeft de verschiltest en de e2e met
10.0.0-next.97 gedraaid (`scripts/citolab-watch.mjs`; gegevens in
`/home/mark/qti3-work/ontwerper-a/citolab/`). Uit die run blijken 14, 15 en 16 opgelost. Bij
5, 7, 8, 10 en 11 zeggen de release-notes dat ze opgelost zijn; dat hebben wij zelf nog niet
getest. 12, 13, 17, 18 en 19 zijn open. De andere punten zijn in next.97 niet nagegaan.
Indienen hoeft alleen nog voor de open issues.

**Stand in 10.0.0-next.99** (2026-12-22, `next`-tag; `latest` is nog 9.6.2). De spec-analist heeft
`scripts/citolab-watch.mjs --try next --e2e` op b469f4d gedraaid. Resultaat van de verschiltest:
236 items, 22 verschillen (9.6.2: 102), geen verschil zonder verdict. De e2e voor de player
slaagde: 54 tests, Chromium en WebKit. Daarnaast is `repro.test.ts` met next.99 gedraaid.

- 13: **open**, 13 items, zelfde aantal als in 9.6.2.
- 17: **open**. `qti-string-match` met een NULL-operand crasht nog ("reading 'toLowerCase'"), in
  beide volgordes.
- 18: **open**. `qti-match` tegen `qti-correct` zonder correct response crasht nog ("reading
  'toString'" van `undefined`). Samen met 17 zijn het nog 3 items in de verschiltest.
- 19: **open**, 1 item.
- 20: **open**. `qti-match(base, var)` zonder antwoord crasht nog; `qti-match(var, base)` geeft nog
  `false`.
- 21: **open**. `qti-not` van de boolean `false` geeft nog `false`; repro-gevallen 3, 11 en 13
  zijn ongewijzigd.

Het enige verschil met 9.6.2 in `repro.test.ts` is geval 10 (`if(variable A)` met `A = false`):
de regels worden niet meer uitgevoerd. Dat komt doordat issue 16 is opgelost. De test faalt daar
met opzet; bij een overstap naar next.99 moet `observed` van dat geval worden bijgewerkt.

**Stand in 10.0.0-next.106** (2026-12-23; `next`-tag, uitgebracht 22-12; `latest` is nog 9.6.2).
Ontwerper-a heeft alle minimale items in een kale pagina gedraaid, met alleen de player
(`cdn/index.js` en `dist/item.css`), in Chromium en WebKit (Playwright 1.65.1). Dat zijn de items
van de spec-analist voor 13–19, de gevallen in `repro/null-operand.json` en
`repro/not-boolean-false.json`, en `repro/view-list.json`. Dezelfde run is gedaan met 9.6.2 en
next.99 als vergelijking. Chromium en WebKit geven in elke versie dezelfde uitkomst; alleen de
tekst van de foutmelding verschilt. Script en uitkomst staan in
`/home/mark/qti3-work/ontwerper-a/repro-next106/` (`run.mjs`, `out.json`). De verschiltest is niet
met next.106 gedraaid.

| # | 9.6.2 (`latest`) | next.106 | Wat next.106 doet |
|---|---|---|---|
| 13 | open | **open** | `CC2_match` met het goede antwoord geeft nog `SCORE` 0; `match_correct` geeft 1. |
| 17 | open | **opgelost** | `qti-string-match` met een NULL-operand crasht niet meer, in beide volgordes. De voorwaarde is NULL, dus de `qti-response-else` draait. |
| 18 | open | **opgelost** | `qti-correct` zonder correct response crasht niet meer. De `qti-match` is NULL, dus de `qti-response-else` draait. |
| 19 | open | **opgelost** | `qti-not` van NULL is NULL (de else-tak draait), ook in `qti-and`. `qti-is-null` en de controles zijn ongewijzigd goed. |
| 20 | open | **opgelost** | `qti-match(base, var)` zonder antwoord crasht niet meer. `qti-not(qti-match(var, base))` zonder antwoord voert de regels niet meer uit, dus `qti-match` geeft NULL en niet meer `false`. |
| 21 | open | **opgelost** | `qti-not` van de boolean `false` geeft `true`. Repro-gevallen 1–7, 9, 11 en 13 voeren de regels nu uit, gevallen 8 en 10 niet; dat is wat de spec vraagt. |
| 22 | open | **open** | Binnen `qti-item view="candidate"` blijven `view="candidate tutor"` en `"tutor candidate"` verborgen. Next.106 vergelijkt nog steeds het hele attribuut. |

14, 15 en 16 zijn ook in next.106 opgelost (zelfde run). Indienen hoeft dus alleen nog voor 13 en
22, en voor de punten die hierboven niet in next.106 zijn nagegaan (1–4, 6, 9 en 12). Voor 5, 7, 8,
10 en 11 zeggen alleen de release-notes dat ze opgelost zijn.

Gevolg voor de overstap naar 10.0: `repro.test.ts` legt het gedrag van 9.6.2 vast. Naar de
uitkomst in de pagina zullen de gevallen voor 17, 18, 20 en 21 daar met next.106 falen. Dat is de
bedoeling, want de fouten zijn opgelost. `repro.test.ts` zelf (jsdom) is niet met next.106
gedraaid. Bij de overstap moet `observed` worden bijgewerkt en kunnen de verdicts in
`known-differences*.json` weg. Voor 22 verandert niets, dus `narrowViews` blijft nodig.

Het label van geval 7 in `repro/not-boolean-false.json` zei eerst "with A,B true (must not fire)".
Het item zet `A` en `B` echter op `false`, dus de regels moeten wel worden uitgevoerd. Het label is
nu "with A,B false (must fire)"; `observed` blijft het gedrag van 9.6.2.

**Spec-verwijzingen nagelopen** door de spec-analist op 2026-12-04, tegen de ASI 3.0.1-XSD, het
Information Model (`info`) en de Implementation Guide (`impl`). Onder elk issue staat een blok
**Spec-toets** in het Nederlands. Dat blok is voor ons en hoort niet in de tekst die we indienen. Waar
het "What we expected" niet klopte, is de Engelse tekst aangepast.

---

## 1. `processResponse()` throws when a `qti-variable` refers to a context variable

**Title:** `processResponse()` throws a TypeError for `qti-variable` referring to a
`qti-context-declaration` (or `QTI_CONTEXT`, or an undeclared identifier)

**Version:** 9.6.2. Chromium 159 and WebKit 27.2.

**Item**

```xml
<qti-context-declaration identifier="LEVEL" cardinality="single" base-type="identifier">
  <qti-default-value><qti-value>basic</qti-value></qti-default-value>
</qti-context-declaration>
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
  <qti-default-value><qti-value>0</qti-value></qti-default-value>
</qti-outcome-declaration>
<qti-item-body>
  <p>Type: <qti-text-entry-interaction response-identifier="RESPONSE"/></p>
</qti-item-body>
<qti-response-processing>
  <qti-response-condition>
    <qti-response-if>
      <qti-match>
        <qti-variable identifier="LEVEL"/>
        <qti-base-value base-type="identifier">advanced</qti-base-value>
      </qti-match>
      <qti-set-outcome-value identifier="SCORE">
        <qti-base-value base-type="float">1</qti-base-value>
      </qti-set-outcome-value>
    </qti-response-if>
  </qti-response-condition>
</qti-response-processing>
```

**Steps:** render the item, call `item.processResponse()`.

**What happens**

- `TypeError: Cannot read properties of undefined (reading 'cardinality')`, thrown from the
  `match` operator.
- After the throw `numAttempts` is `1`, `completionStatus` is `null` and `SCORE` keeps its default.
- `item.variables` has no entry for `LEVEL`: the context declaration is not registered as a
  variable.
- The same happens for any identifier that is not declared.
- The same happens for a field of the built-in `QTI_CONTEXT`:

  ```xml
  <qti-match>
    <qti-field-value field-identifier="candidateIdentifier">
      <qti-variable identifier="QTI_CONTEXT"/>
    </qti-field-value>
    <qti-base-value base-type="string">c1</qti-base-value>
  </qti-match>
  ```

  `processResponse()` throws the same `TypeError` (`reading 'cardinality'`), after the console
  warnings "QTI_CONTEXT not available" and "getVariables: could not read a value from
  <qti-field-value> TypeError: Cannot read properties of undefined (reading 'QTI_CONTEXT')".
  Inside `qti-is-null` the same expression does not throw and gives true.
- With `<qti-is-null><qti-variable identifier="LEVEL"/></qti-is-null>` nothing is thrown, but the
  result is true: the default value `basic` of the declaration is not used.

**What we expected**

- References to the built-in `QTI_CONTEXT` and its fields succeed: "any references within an item
  or an assessment to the QTI_CONTEXT variable, or to the three built-in fields, must succeed i.e.
  it MUST NOT result in a null pointer exception" (Information Model §2.2.2.1, also §4.1.10).
- A declared context variable is an item variable (§2.2.2) and can be read in response processing
  (§5.34). Without a value from the delivery system we would expect its `qti-default-value`; the
  spec says only that "the point at which a variable is set to its default value varies depending
  on the type of context variable" (§5.34.4).
- For an identifier that is not declared we ask for robustness, not conformance: such an item is
  invalid ("All variables must be declared", §2.2.2; §7.47.1). Reporting the problem instead of
  throwing would help authoring tools.

**Spec-toets** (niet indienen):
- Paragrafen:
  - `info§2.2.2#Variables`;
  - `info§2.2.2.1#IV_Context` (QTI_CONTEXT, MUST NOT);
  - `info§4.1.10#RootAttribute_AssessmentItem_qti-context-declaration` ("must be fully resolved
    prior to any further processing");
  - `info§5.34#Data_ContextDeclaration`;
  - `info§5.34.4#DataAttribute_ContextDeclaration_qti-default-value`;
  - `info§7.47#Derived_Variable` en `§7.47.1`.
- Wat de spec eist en wat niet:
  - De crash op `QTI_CONTEXT` is een **spec-schending**.
  - Dat `LEVEL` niet als variabele bestaat, is dat ook: een contextvariabele is een itemvariabele.
  - Dat de default gebruikt wordt, is een **redelijke lezing**. De spec zegt alleen dat het moment
    "varies". Het is geen harde eis; daarom staat het in de tekst als "we would expect".
  - "Evaluates to NULL" voor een niet-gedeclareerde variabele staat **niet in de spec**. Het item is
    ongeldig, en de spec beschrijft geen gedrag voor ongeldige items. Daarom heb ik het
    geherformuleerd als verzoek om robuustheid. Voorstel: haal "or an undeclared identifier" uit
    de titel.
- **Het voorbeeld voor `QTI_CONTEXT` is zelf ongeldig.** `<qti-variable identifier="QTI_CONTEXT"/>`
  direct in `qti-match` vergelijkt een record met een identifier (`info§2.11`, EXPR-01).
  - Test opnieuw met een geldige vorm: `<qti-match><qti-field-value
    field-identifier="candidateIdentifier"><qti-variable identifier="QTI_CONTEXT"/></qti-field-value><qti-base-value
    base-type="string">…</qti-base-value></qti-match>`.
  - Neem die vorm op in het issue. De melding "reading 'QTI_CONTEXT'" komt waarschijnlijk vóór de
    typecontrole, maar dat moeten we zien.
  - **Gedaan (ontwerper-c, 2026-12-04, Chromium, 9.6.2):** de geldige vorm crasht ook, met
    dezelfde TypeError uit `match`; de tekst van het issue gebruikt nu die vorm.
- Eigen bevinding: onze `validate` meldt een `qti-variable` naar een niet-gedeclareerde identifier
  **niet** (nagegaan met een item met `NOPE`: alleen AUTH-01). Dat is een gat in de catalogus;
  gemeld aan de lead.

**Why it matters to us:** an editor preview cannot let one item take the whole attempt down. We
now catch the exception around `processResponse()`.

---

## 2. `max-choices` on `qti-choice-interaction`

**Title:** `max-choices` greater than 1 is not enforced in Chromium, and earlier choices are dropped
in WebKit

**Version:** 9.6.2.

**Item**

```xml
<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="identifier"/>
<qti-item-body>
  <qti-choice-interaction response-identifier="RESPONSE" max-choices="2" shuffle="false">
    <qti-prompt>Choose at most two.</qti-prompt>
    <qti-simple-choice identifier="a">A</qti-simple-choice>
    <qti-simple-choice identifier="b">B</qti-simple-choice>
    <qti-simple-choice identifier="c">C</qti-simple-choice>
  </qti-choice-interaction>
</qti-item-body>
```

**Steps:** click A, then B, then C (or Tab and Space on each). Read `RESPONSE` from
`item.variables` after each step.

**What happens**

| After | Chromium 159 | WebKit 27.2 |
|---|---|---|
| A | `["a"]` | `["a"]` |
| B | `["a","b"]` | `["b"]` |
| C | `["a","b","c"]`, `validate()` is false, message "Please select no more than 2 options." | `["b","c"]`, `validate()` is true |

- Chromium: the third choice is accepted, above the maximum. `processResponse()` returns `false`.
- WebKit: the second choice replaces the first. With `max-choices="3"` on the same three choices
  every choice replaces the one before (`["a"]`, `["b"]`, `["c"]`). With `max-choices="0"` the
  choices add up as expected. An item with `min-choices="2" max-choices="3"` and four choices also
  adds up as expected.

**What we expected**

- A choice made within the maximum stays selected. The candidate's task is "to select one or more
  of the choices, up to a maximum of max-choices" (Implementation Guide §3.2.2). In WebKit a
  second choice under `max-choices="2"` replaces the first, so the response no longer is what the
  candidate selected.
- The same response in both browsers for the same steps.
- For a choice above the maximum, either of two behaviours, documented. `max-choices` is "the
  maximum number of choices that the candidate is allowed to select" (Information Model §5.30.2).
  The spec does not say whether an extra choice is refused, or accepted and reported as invalid.
  It does provide a message "upon violation of the max-choices constraint"
  (`data-max-selections-message`, §5.30.6). With `validate-responses="false"` "invalid responses
  may be accepted" (§7.19.7).

**Not sure:** the WebKit result was seen in Playwright's WebKit build only, with the mouse and with
the keyboard. We have not yet repeated it in Safari.

**Spec-toets** (niet indienen):
- Paragrafen:
  - `info§5.30.2#DataCharacteristic_ChoiceInteraction.Attr_max-choices` (de cardinality multiple
    in het voorbeeld klopt: "greater than 1 … must be bound to a response with multiple
    cardinality");
  - `info§5.30.6#DataCharacteristic_ChoiceInteraction.Attr_data-max-selections-message`;
  - `info§7.19.7#DerivedCharacteristic_ItemSessionControl.Attr_validate-responses`;
  - `impl§3.2.2#h.j9nu1oa1tu3b`.
- **WebKit** is een spec-fout: een keuze binnen het maximum verdwijnt.
- **Chromium** (accepteren, ongeldig melden, met melding) is een verdedigbare lezing.
  - §5.30.6 gaat ervan uit dat het maximum overschreden kan worden.
  - §7.19.7 staat ongeldige antwoorden toe zonder `validate-responses`.
  - §5.30.2 ("allowed to select") kan ook gelezen worden als "weigeren".
  - **De spec laat dit open.** Daarom vragen we in de tekst om documentatie, niet om één gedrag.
- "Same response in both browsers" is geen spec-eis, maar wel een redelijke verwachting.

---

## 3. `qti-text-entry-interaction` renders an input without an accessible name

**Title:** The `<input>` of `qti-text-entry-interaction` has no accessible name (axe: `label`,
critical)

**Version:** 9.6.2. Chromium 159 and WebKit 27.2.

**Item**

```xml
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/>
<qti-item-body>
  <p>How high does the water stand?
    <qti-text-entry-interaction response-identifier="RESPONSE"/> m</p>
</qti-item-body>
```

**Steps:** render the item, run axe-core 4.14.1 with the WCAG 2.2 AA tags on the host element.

**What happens**

- axe reports `label` (critical) for `qti-text-entry-interaction` › `input`.
- The input in the shadow root is
  `<input part="input" spellcheck="false" autocomplete="off" name="RESPONSE" type="text" maxlength="1000">`.
- `aria-label="Water level in metres"` on `qti-text-entry-interaction` is not passed on to the
  input. The same holds for `aria-labelledby` pointing at an element in the item body.
- With `placeholder-text="metres"` the input gets `placeholder="metres"` and axe is silent, but a
  placeholder is a weak name.

**What we expected:** the author's label reaches the input.
- In QTI 3.0.1 `qti-text-entry-interaction` may carry `aria-label` and `aria-labelledby` (class
  ARIABaseEmpty, Information Model §7.1.5 and §7.1.6). The item below is valid against
  `imsqti_asiv3p0p1_v1p0.xsd`:
  `<qti-text-entry-interaction response-identifier="RESPONSE" aria-label="Water level in metres"/>`.
- The Implementation Guide lists `aria-label` and `aria-labelledby` in the subset of ARIA used in
  assessment content (§5.1). It says that "web-based text alternative content (like aria-label …)
  should be delivered in the presentation markup, regardless of any specific PNP settings"
  (§5.1.1).
- `aria-labelledby` points at an element outside the shadow root, and an ID reference does not
  cross that boundary. The player would have to resolve it itself, for instance by copying the
  text into `aria-label` on the input, or by using `ElementInternals`.
- Without an author's label a default name would still help (WCAG 2.2 SC 4.1.2 and 3.3.2).

**Spec-toets** (niet indienen):
- **De bewering in de vorige versie was fout.** In de 3.0.1-XSD erft
  `TextEntryInteractionDType` van `BaseSequenceXBaseEmptyDType`, en die van `ARIABaseEmptyDType`.
  Daarin staan `role`, `aria-label`, `aria-labelledby`, `aria-describedby` en andere.
  - Nagerekend: een item met `aria-label` op de ene en `aria-labelledby` op de andere
    text-entry-interactie is geldig in libxml2 en in Xerces.
  - Paragrafen: `info§7.1.5#DerivedCharacteristic_ARIABaseEmpty.Attr_aria-label`,
    `info§7.1.6#DerivedCharacteristic_ARIABaseEmpty.Attr_aria-labelledby`, `info§5.162#Data_TextEntryInteraction`,
    `impl§5.1` (lijst van de ARIA-subset; het anker in het document is kapot: `#h.97nurriqqw6`),
    `impl§5.1.1#h.fdgbnn6qmtpr` ("should be delivered").
- De sterkte van de eis is **SHOULD** (Implementation Guide), geen MUST.
- Andere wegen, en waarom ze niet werken:
  - **Een prompt** kan niet. `qti-text-entry-interaction` is inline en heeft een lege
    inhoud; `qti-prompt` hoort alleen bij blokinteracties (BasePromptInteraction).
  - **Het QTI-attribuut `label`** is voor auteurssystemen ("application specific data",
    `info§5.17.5`), niet voor de kandidaat.
  - **`placeholder-text`** is bedoeld om de interactie "in speech based environments" te
    verwoorden (`info§5.162.6#DataCharacteristic_TextEntryInteraction.Attr_placeholder-text`). Dat
    is dus geen naam, maar het is meer dan een visuele hint. Daarom is "meant as a hint" uit de
    tekst gehaald.
- `data-aria-label` is geen QTI-attribuut. Ik heb het uit het issue gehaald.
- Gevolg voor ons: onze editor kan een naam voor een tekstvak gewoon als `aria-label` schrijven.
  De a11y-catalogus in de matrix behandelt dat al via de ARIA-lijst (ADR 0043).

---

## 4. Arrow keys do nothing in a single-choice `qti-choice-interaction`

**Title:** Radio group: arrow keys do not move between `qti-simple-choice` elements; every choice is
a tab stop

**Version:** 9.6.2. Chromium 159 and WebKit 27.2.

**Item**

```xml
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
<qti-item-body>
  <qti-choice-interaction response-identifier="RESPONSE" max-choices="1" shuffle="false">
    <qti-prompt>Choose one.</qti-prompt>
    <qti-simple-choice identifier="a">A</qti-simple-choice>
    <qti-simple-choice identifier="b">B</qti-simple-choice>
    <qti-simple-choice identifier="c">C</qti-simple-choice>
  </qti-choice-interaction>
</qti-item-body>
```

**Steps:** Tab into the interaction, press ArrowDown, ArrowRight, Tab, Space, Tab.

**What happens**

- The interaction has the role `radiogroup` and each choice the role `radio` (through
  `ElementInternals`); each choice has `tabindex="0"`.
- Tab: focus on A. ArrowDown and ArrowRight: focus stays on A, nothing is selected.
- Tab: focus on B. Space: B is selected. Tab: focus on C.

**What we expected:** the keyboard pattern that the WAI-ARIA Authoring Practices give for a radio
group: one tab stop for the group, and arrow keys that move focus and selection between the radios.
A screen reader announces "radio button, 1 of 3", and its users will press the arrows.

This is a request, not a conformance report. The choices can be operated with Tab and Space, so
WCAG 2.1.1 (Keyboard) is met. QTI itself says nothing about keyboard patterns. The Authoring
Practices are guidance, not a standard.

**Spec-toets** (niet indienen):
- **Geen QTI-eis.** Information Model en Implementation Guide zeggen niets over toetsenbordgedrag
  van een choice interaction. Er staat ook niets over pijltjestoetsen of tab stops (nagezocht op
  "arrow", "keyboard" en "tab stop").
  - `impl§5.1` verwijst algemeen naar WCAG 2.0 AA en ARIA 1.0. `radiogroup` staat alleen als
    rolwaarde in de ARIA-enumeratie.
- **Geen WCAG-fout.**
  - SC 2.1.1 eist dat alles met het toetsenbord kan; Tab en Space doen dat.
  - SC 2.4.3 (focusvolgorde) is ook in orde.
- **Wel ARIA APG** ("Radio Group Pattern"). Die is niet-normatief. Daarom heb ik de tekst
  herschreven als verzoek. De titel mag blijven.

---

## 5. `qti-catalog-info` is rendered as visible text

Added by ontwerper B (step 11), 2026-12-04. This promotes the observation "`qti-catalog-info` wordt
als gewone tekst onder de vraag getoond" below to an issue, with a minimal item.

**Title:** The content of `qti-catalog-info` (all cards of all catalogs) is shown to every
candidate as plain text after the item body

**Version:** 9.6.2. Chromium 159 and WebKit 27.2.

**Item** (valid against `imsqti_asiv3p0p1_v1p0.xsd` in libxml2 and Xerces)

```xml
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/>
<qti-item-body>
  <p data-catalog-idref="c1">A bee has six legs.</p>
  <p>How many legs? <qti-text-entry-interaction response-identifier="RESPONSE" aria-label="Number of legs"/></p>
</qti-item-body>
<qti-catalog-info>
  <qti-catalog id="c1">
    <qti-card support="glossary-on-screen"><qti-html-content>GLOSSARY: legs are limbs.</qti-html-content></qti-card>
    <qti-card support="spoken"><qti-html-content>SPOKEN: A bee has six legs.</qti-html-content></qti-card>
  </qti-catalog>
</qti-catalog-info>
```

**Steps:** render the item as above (no PNP, no other setup) and read `host.innerText`. The same
happens inside `item-container` (`ic.itemDoc = qtiTransformItem().parse(xml).htmlDoc()`).

**What happens**

- `innerText` is `"A bee has six legs.\n\nHow many legs? \n\nGLOSSARY: legs are limbs. SPOKEN: A bee
  has six legs."` (Chromium; WebKit the same with one line break less).
- `qti-catalog-info` has `display: inline` and a height of 17 px (Chromium) or 22 px (WebKit). It has
  no `aria-hidden`, so a screen reader reads the cards too.
- The text of every card is shown, whatever the support. The spoken text ends up on screen, and the
  glossary is not attached to the paragraph that refers to it.

**What we expected**

- Without a PNP that asks for a support, the catalog content is not presented. Catalogs hold content
  "that is presented to candidates based on their candidate profile (PNP) requirements"
  (Implementation Guide §3.1.1.9; worked out in §5).
- With a PNP: only the cards for the supports that are switched on, attached to the element with the
  matching `data-catalog-idref`. If the player does not support catalogs yet, hiding
  `qti-catalog-info` would be enough.

**Workaround in our preview:** a stylesheet in the shadow root of `item-container` with
`qti-catalog-info { display: none !important; }`. We show the catalog content ourselves, from our
own model (`readAs`), as notes next to the question.

**Spec-toets** (niet indienen):
- Het "expected" klopt.
  - `impl§3.7.10#h.m3ftkzwqnzhm`: "Catalog content in a QTI 3 Item is considered 'dormant' because it
    is only presented to candidates if their PNP information or their program's business rules
    indicate that the delivery system should provide them with the support-specific content".
  - `impl§3.1.1.9#h.a1ox0r24ofsj`: catalogs hold content "presented to candidates based on their
    candidate profile (PNP) requirements".
- Sterkte: de Implementation Guide beschrijft dit als het doel van catalogs ("is only presented"),
  niet als losse MUST. Toch is "alles tonen aan iedereen" duidelijk in strijd met wat een catalog
  is. Een spoken-kaart op het scherm is bovendien inhoud voor een andere support.
- Voorstel: zet de zin "considered 'dormant' …" letterlijk in het issue. Ik heb hem hierboven
  niet in de Engelse tekst gezet, zodat ontwerper B kan kiezen.
- Zonder `aria-hidden` leest een schermlezer de kaarten ook voor. Dat is hetzelfde probleem, geen
  apart spec-punt.

---

## 6. `completionStatus` is set by the player after `processResponse()`

Added by the spec analyst, 2026-12-04. Reproduced in a bare page with only the player
(`cdn/index.global.js`, `dist/item.css`), in Chromium 159 and WebKit 27.2. Both give the same
result.

**Title:** `processResponse()` sets `completionStatus` to `completed` (or `incomplete`), although
the response processing does not set it

**Version:** 9.6.2. Chromium 159 and WebKit 27.2.

**Item** (non-adaptive; the standard template does not set `completionStatus`; valid against `imsqti_asiv3p0p1_v1p0.xsd` in libxml2 and Xerces, also with `min-choices="1"`)

```xml
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
  <qti-correct-response><qti-value>a</qti-value></qti-correct-response>
</qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
  <qti-default-value><qti-value>0</qti-value></qti-default-value>
</qti-outcome-declaration>
<qti-item-body>
  <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
    <qti-prompt>Choose one.</qti-prompt>
    <qti-simple-choice identifier="a">A</qti-simple-choice>
    <qti-simple-choice identifier="b">B</qti-simple-choice>
  </qti-choice-interaction>
</qti-item-body>
<qti-response-processing
  template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
```

**Steps:** render the item, set `RESPONSE` with `item.updateResponseVariable('RESPONSE', 'a')` (or
`'b'`, or leave it empty), call `item.processResponse()`. Then read `completionStatus` from
`item.variables`. For the last row add `min-choices="1"` to the interaction and give no answer.

**What happens**

| Response | before | after `processResponse()` | SCORE |
|---|---|---|---|
| `a` (right) | `unknown` | `completed` | 1 |
| `b` (wrong) | `unknown` | `completed` | 0 |
| none | `unknown` | `completed` | 0 |
| none, with `min-choices="1"` | `unknown` | `incomplete` | 0 |

**What we expected:** `unknown` after each of these attempts.
- The Information Model (§2.2.2.3, Outcome Variables) says that `completionStatus` "starts with the
  reserved value 'not_attempted'. At the start of the first attempt it changes to the reserved value
  'unknown'. It remains with this value for the duration of the item session unless set to a
  different value by a setOutcomeValue rule in responseProcessing."
- "Non-adaptive Items are not required to set a value for completionStatus, but they may do so."
- Neither `match_correct` nor any other standard template sets it.

So the value depends on what the item's response processing does, not on the player. A player that
sets `completed` itself makes a non-adaptive item look finished, and an invalid response look
`incomplete`. Both are assertions the item did not make.

If setting `completed` after the attempt is meant as delivery behaviour (the session is closed),
that could be documented. It is still not the value of the item variable.

**Spec-toets** (niet indienen):
- Paragraaf: `info§2.2.2.3#IV_Outcome`, letterlijk geciteerd. "remains with this value … unless set
  … by a setOutcomeValue rule" is normatief geformuleerd. De zin ervoor zegt "Delivery Engines must
  maintain the value".
- Onze engine geeft `unknown`. Dat klopt; zie ADR 0033, aanvulling "`completionStatus` na een
  poging".
- Spec-afwijking, geen toegestaan verschil tussen players.
- Kanttekening bij "before":
  - De spec begint met `not_attempted` en wordt `unknown` "at the start of the first attempt".
  - Of het tonen van het item al het begin van de poging is, laat de spec open (`info§2.2.1`:
    een poging begint als de sessie naar *interacting* gaat).
  - Daarom staat `unknown` vóór het antwoorden niet in het issue.
- Gereproduceerd door de spec-analist met een kaal script (Playwright 1.65.1). De standaardtemplates
  in `spec/rptemplates/` zetten `completionStatus` nergens.

---

## 7–12. `qti-test`: a whole test in the player

Added by ontwerper-a, 2026-12-19, from the spike for the preview of a test (ADR 0052, aanvulling
2026-12-19). Reproduced with one test in a bare page (`cdn/index.global.js`), in Chromium and
WebKit (Playwright 1.65.1); both give the same result. The test is loaded with
`test-container.testXML`; every item `href` is a `blob:` URL.

**The test** (two parts, six items; items are single choice with `A` right, scored 1 or 0)

```xml
<qti-test-part identifier="P1" navigation-mode="linear" submission-mode="individual">
  <qti-assessment-section identifier="S1" title="Section one" visible="true">
    <qti-assessment-item-ref identifier="I1" href="…">
      <qti-branch-rule target="I3">
        <qti-match><qti-variable identifier="I1.SCORE"/><qti-base-value base-type="float">0</qti-base-value></qti-match>
      </qti-branch-rule>
    </qti-assessment-item-ref>
    <qti-assessment-item-ref identifier="I2" href="…"/>
    <qti-assessment-item-ref identifier="I3" href="…">
      <qti-pre-condition>
        <qti-match><qti-variable identifier="I1.SCORE"/><qti-base-value base-type="float">0</qti-base-value></qti-match>
      </qti-pre-condition>
    </qti-assessment-item-ref>
  </qti-assessment-section>
  <qti-time-limits max-time="5"/>
</qti-test-part>
<qti-test-part identifier="P2" navigation-mode="nonlinear" submission-mode="individual">
  <qti-assessment-section identifier="S2" title="Section two" visible="true">
    <qti-selection select="1"/>
    <qti-ordering shuffle="true"/>
    <qti-assessment-item-ref identifier="I4" href="…"/>
    <qti-assessment-item-ref identifier="I5" href="…"/>
    <qti-assessment-item-ref identifier="I6" href="…"/>
  </qti-assessment-section>
</qti-test-part>
<!-- outcome processing: SCORE = sum of the item scores; PASS = yes when SCORE >= 2;
     qti-test-feedback access="atEnd" on PASS = yes -->
```

**What works well** (not an issue, for the record): branch rules and pre-conditions in the linear
part (I1 wrong goes to I3; I1 right goes to I2 and skips I3, with `cito-test-items-skipped`);
`qti-ordering` shuffles with `QTI_CONTEXT.seed`, the same seed gives the same order; response
processing per item, `qti-test-variables` and outcome processing when the host calls
`outcomeProcessing()`; `getTestFeedback('atEnd')`; `state` restores a session with its answers.

### 7. `qti-selection` is ignored

**Steps:** load the test, read the item refs of `S2` from the test element.
**What happens:** all three item refs of `S2` stay, in every seed.
**What we expected:** one of them. `select="1"` selects one child of the section for the candidate
(info§7.37, Selection).

### 8. `qti-time-limits` is ignored

**Steps:** load the test, wait longer than 5 seconds in `P1`.
**What happens:** nothing: no time is kept and the part does not end. The element is left in the
test document untouched.
**What we expected:** the part ends after `max-time` (info§7.40: "the delivery engine … must
enforce"). How the remaining time is shown is up to the delivery system.

### 9. `test-next` is disabled on the last item of a test part

**Steps:** answer I1 wrong, so the test goes to I3, the last item of `P1`. Use `test-end-attempt`.
**What happens:** `test-next` stays disabled on I3: `sectionItems` is built from the active part
only. Calling `navigateTo('item', 'I6')` on the test does go to `P2`.
**What we expected:** Next goes on to the first item of the next part. When I1 is answered right,
it does: from I2 the request for I3 passes the pre-condition and lands in `P2`.

### 10. `navigateTo` goes back into a linear part

**Steps:** go from `P1` (linear) to I6 in `P2` (nonlinear). Call `navigateTo('item', 'I1')`.
**What happens:** I1 is shown again. `_isLinearNavigationRestricted` looks only at the mode of the
part the candidate is in now.
**What we expected:** a request into a linear part that the candidate has left is refused, as one
within it is (info§7.39, `navigation-mode="linear"`: the candidate cannot go back).

### 11. No outcome processing and no end at the end of the test

**Steps:** answer the last item and press Next.
**What happens:** `cito-test-end-reached` comes only when a branch rule goes to `EXIT_TEST` or
when no item is left after a "next" step; `test-next` is disabled on the last item, so a host that
uses it never gets the event. Outcome processing does not run and no test feedback is shown.
**What we expected:** an end the host can react to, and outcome processing at that end (info§2.2.3,
outcome processing "at the end of the test"). Whether the player shows test feedback itself is up
to the delivery system; `getTestFeedback` gives the host what it needs.

### 12. `qti-outcome-maximum` is not implemented

**Steps:** a test whose outcome processing sets `MAXSCORE` with
`<qti-sum><qti-outcome-maximum outcome-identifier="SCORE"/></qti-sum>` (what the editor writes for
a new test); answer the items and call `outcomeProcessing()`.
**What happens:** it throws `e.calculate is not a function`. `SCORE`, set by an earlier rule, has
its value; `MAXSCORE` keeps its default.
**What we expected:** the sum of the maxima of the items (info, `qti-outcome-maximum`).
**Also:** `qti-outcome-minimum` is missing in the same way, and the player never reads
`normal-minimum` or `normal-maximum` of an outcome declaration (no occurrence of either name in
9.6.2; found by reading the build, not by running it). For `qti-outcome-minimum` we expect the
items without a declared minimum to be left out (info§2.11.2.6: "Items with no declared minimum
are ignored"), not counted as 0.
**Still in 10.0.0-next.97** (spec-analist, 2026-12-19, by reading the npm package): the
documentation of `qti-outcome-declaration` in `dist/elements.d.ts` and `dist/custom-elements.json`
says `normal-minimum` and `normal-maximum` are "Not implemented", "read by `qti-outcome-minimum`
[resp. `-maximum`], which is not implemented either". No JavaScript file of the build contains
either expression name.

**Spec-toets** (niet indienen, ontwerper-a; nog door de spec-analist na te lopen):
- 7 en 8 zijn spec-afwijkingen. 9 en 11 gaan over het gedrag van de host-componenten; 11 is
  deels documentatie.
- 10 is een afwijking: `navigation-mode` geldt voor het hele part.
- Ook gezien, geen issue: `qti-assessment-section-ref` wordt niet geladen (geen code in 9.6.2),
  en de shuffle van `qti-ordering` gebruikt een ander algoritme dan onze engine. De preview van een
  toets geeft de player daarom een **spelerskopie** met selectie, volgorde en sectiebestanden al
  opgelost (ADR 0052, aanvulling 2026-12-19).

---

## 13–21. Response processing compared with our engine

Added by the spec analyst, 2026-12-19, from the engine comparison of model-dev
(`packages/preview-citolab/src/engine-diff`: every scoring item of the official examples, answered
right, wrong and not at all, scored by the player and by our engine). Every case below was then
reproduced with a minimal item in a bare page, using only the player (`cdn/index.js`, imported as
a module, and `dist/item.css`), in Chromium and WebKit (Playwright 1.65.1). Both give the same
result. All items are valid against `imsqti_asiv3p0p1_v1p0.xsd` (Xerces). Each uses the head at
the end of this document.

**Steps** (the same for every case): render the item with
`host.appendChild(qtiTransformItem().parse(xml).htmlDoc())`, set the response with
`item.updateResponseVariable('RESPONSE', …)` (or leave it unset), call `item.processResponse()`,
then read `item.variables`.

The body of the choice items:

```xml
<qti-item-body>
  <qti-choice-interaction response-identifier="RESPONSE" max-choices="0">
    <qti-simple-choice identifier="A">A</qti-simple-choice>
    <qti-simple-choice identifier="B">B</qti-simple-choice>
    <qti-simple-choice identifier="C">C</qti-simple-choice>
  </qti-choice-interaction>
</qti-item-body>
```

### 13. A standard template other than the three core ones does nothing

**Title:** `qti-response-processing template="…/CC2_match.xml"` is ignored: `SCORE` stays at its
default

**Item**

```xml
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
  <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
</qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
  <qti-default-value><qti-value>0</qti-value></qti-default-value>
</qti-outcome-declaration>
<!-- the item body above -->
<qti-response-processing
  template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/CC2_match.xml"/>
```

**What happens:** with response `A`, `SCORE` is `0`. With `match_correct.xml` as the template, the
same item gives `1`.

**What we expected:** `1`. `CC2_match.xml` sets `SCORE` to 1 when `RESPONSE` matches its correct
response. The Information Model lists it with `CC2_match_basic.xml` and `CC2_map_response.xml`
among "six standard response processing templates" (§2.5.1). It also says that a delivery engine
which supports generalized response processing needs no special mechanism, "as a template file can
be parsed directly". Items from Common Cartridge use these templates.

**Spec-toets** (niet indienen):
- `info§2.5.1#RPTemplate`: "There are six standard response processing templates available",
  waarna per template de URL volgt, met de CC2-varianten als "Full template URL (Common
  Cartridge)".
- `info§4.6.1#RootCharacteristic_ResponseProcessing.Attr_template`: "it may be used to locate an
  externally defined responseProcessing template". Dat is **geen MUST**. Daarom staat er "we
  expected" en niet "the spec requires".
- De verwijzing van model-dev naar `info§5.115` klopt niet. Het `template`-attribuut staat in §4.6.1.
- In de voorbeelden van 1EdTech gebruiken 10 items (`QUE_10*.xml`, Common Cartridge-pakket) een CC2-template.

### 14. `qti-multiple` puts `[object Object]` where a NULL value was

**Opgelost in 10.0.0-next.97** (verschiltest van ontwerper-a, 2026-12-19). Niet meer indienen.

**Item**

```xml
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
  <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
</qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
  <qti-default-value><qti-value>0</qti-value></qti-default-value>
</qti-outcome-declaration>
<qti-outcome-declaration identifier="FB" cardinality="multiple" base-type="identifier"/>
<!-- the item body above -->
<qti-response-processing>
  <qti-set-outcome-value identifier="FB">
    <qti-multiple>
      <qti-variable identifier="FB"/>
      <qti-base-value base-type="identifier">X</qti-base-value>
    </qti-multiple>
  </qti-set-outcome-value>
</qti-response-processing>
```

**What happens:** after `processResponse()` with response `A`, `FB` holds two values: an object
(shown as `[object Object]`) and `X`.

**What we expected:** `FB` is `{X}`. `FB` has no default value, so it is NULL. The Information
Model says of `qti-multiple`: "All sub-expressions with NULL values are ignored" (§2.11.3.8). A
`qti-match-feedback` or `qti-member` on `FB` then gives a different result than intended.

**Spec-toets** (niet indienen):
- `info§2.11.3.8#OpMultiple`, letterlijk geciteerd.
- Een lege container is ook NULL: "Empty containers and empty strings are always treated as NULL
  values" (`info§2.2.2`, Item Variables).
- Spec-afwijking.

### 15. `qti-multiple` keeps a container as one value

**Opgelost in 10.0.0-next.97** (verschiltest van ontwerper-a, 2026-12-19). Niet meer indienen.

**Item:** as in issue 14, but `RESPONSE` has `cardinality="multiple"` and the expression is
`<qti-multiple><qti-variable identifier="RESPONSE"/><qti-base-value base-type="identifier">X</qti-base-value></qti-multiple>`.

**What happens:** with response `['A', 'B']`, `FB` holds two values: `A,B` (the container as one
value) and `X`.

**What we expected:** `{A, B, X}`. "Sub-expressions with multiple cardinality have their
individual values added to the result: containers cannot contain other containers" (§2.11.3.8).

**Spec-toets** (niet indienen): `info§2.11.3.8#OpMultiple`, letterlijk geciteerd. Spec-afwijking.
In de voorbeelden geeft `multi-input.xml` daardoor andere feedback.

### 16. `qti-response-if` runs its rules when the condition is the boolean `false`

**Opgelost in 10.0.0-next.97** (verschiltest van ontwerper-a, 2026-12-19). Niet meer indienen.

**Item**

```xml
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
  <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
</qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
  <qti-default-value><qti-value>0</qti-value></qti-default-value>
</qti-outcome-declaration>
<qti-outcome-declaration identifier="SEEN" cardinality="single" base-type="boolean">
  <qti-default-value><qti-value>false</qti-value></qti-default-value>
</qti-outcome-declaration>
<!-- the item body above -->
<qti-response-processing>
  <qti-response-condition>
    <qti-response-if>
      <qti-variable identifier="SEEN"/>
      <qti-set-outcome-value identifier="SCORE">
        <qti-base-value base-type="float">1</qti-base-value>
      </qti-set-outcome-value>
    </qti-response-if>
  </qti-response-condition>
</qti-response-processing>
```

**What happens:** `SCORE` is `1`.

**What we expected:** `0`. The rules of a `qti-response-if` run only "if the expression is 'true'",
"otherwise they are skipped" (§5.117). Perhaps the value is kept as the text `"false"`, which is
truthy.

**Spec-toets** (niet indienen):
- `info§5.117#Data_ResponseIf` (Description): "If the expression is 'true' then the sub-rules are
  processed, otherwise they are skipped (including if the expression is NULL)".
- De verwijzing van model-dev naar `info§5.114.1` klopt niet; ResponseIf is §5.117.
- Spec-afwijking.
- In de voorbeelden geeft `Example03-feedbackBlock-solution.xml` (`seenSolution`) daardoor score 0
  bij een goed antwoord.

### 17. `processResponse()` throws on `qti-string-match` with a NULL operand

**Item:** a text entry (`RESPONSE`, single string, correct response `Paris`). The response processing
is `qti-response-if` on
`<qti-string-match case-sensitive="false"><qti-variable identifier="RESPONSE"/><qti-base-value base-type="string">Paris</qti-base-value></qti-string-match>`,
setting `SCORE` to 1, with a `qti-response-else` that sets `SCORE` to 2.

**What happens:** with no response, `processResponse()` throws: "Cannot read properties of null
(reading 'toLowerCase')" in Chromium, "null is not an object (evaluating 'e.value.toLowerCase')" in
WebKit. `SCORE` stays `0`, and no later rule runs. With an empty string as the response, `SCORE` is
`2`, as expected.

**What we expected:** `SCORE` is `2`. "If either sub-expression is NULL then the operator results
in NULL" (§2.11.3.45). A NULL condition skips the `qti-response-if` (§5.117), so the
`qti-response-else` runs.

**Spec-toets** (niet indienen):
- `info§2.11.3.45#OpStringMatch` en `info§5.117#Data_ResponseIf`, letterlijk geciteerd.
- Spec-afwijking.
- `qti-match` met een NULL-operand gaat in een minimaal item goed als de NULL de **eerste** operand
  is (het geeft dan `false`, geen NULL; zie issue 20). Het geval dat model-dev bij
  `TextEntrysubset_806481421.xml` zag, zit in `qti-string-match` zelf (dit issue): met één NULL
  operand, op welke plaats ook, gooit het (minimale items van model-dev: beide volgordes).

### 18. `processResponse()` throws on `qti-correct` when no correct response is declared

**Item:** as in issue 14, but the response declaration has no `qti-correct-response`, and there is no
`FB`. The response processing is `qti-response-if` on
`<qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>`,
setting `SCORE` to 1, with a `qti-response-else` that sets `SCORE` to 2.

**What happens:** with response `A`, `processResponse()` throws: "Cannot read properties of
undefined (reading 'toString')" in Chromium, "undefined is not an object (evaluating
'e.value.toString')" in WebKit. `SCORE` stays `0`.

**What we expected:** `SCORE` is `2`. `qti-correct` "returns the associated qti-correct-response or
NULL if no correct value was declared" (§2.11.1.4). `qti-match` with a NULL operand is NULL
(§2.11.3.28), so the `qti-response-else` runs.

**Spec-toets** (niet indienen):
- `info§2.11.1.4#ExpCorrect` en `info§2.11.3.28#OpMatch`, letterlijk geciteerd.
- Spec-afwijking.
- Het item is geldig: een `qti-correct-response` is optioneel.

### 19. `qti-not` of NULL gives `true`

**Title:** `qti-not` returns `true` when its sub-expression is NULL, so rules run that should be
skipped

**Item:** as in issue 14, but `RESPONSE` has `cardinality="multiple"` and there is no `FB`. The
response processing is `qti-response-if` on
`<qti-not><qti-member><qti-base-value base-type="identifier">A</qti-base-value><qti-variable identifier="RESPONSE"/></qti-member></qti-not>`,
setting `SCORE` to 1, with a `qti-response-else` that sets `SCORE` to 2.

**What happens:** with no response, `SCORE` is `1`. The `qti-member` itself is right: wrapped in
`qti-is-null` it gives `true`. The fault is in `qti-not`: the same happens with
`<qti-not><qti-variable identifier="NB"/></qti-not>`, where `NB` is a boolean outcome without a
default value. With response `['B']` (`SCORE` 1) and `['A']` (`SCORE` 2) it works as expected.
Same result in 9.6.2 and 10.0.0-next.97.

**What we expected:** `SCORE` is `2`. "If either sub-expression is NULL then the result of the
operator is NULL" (§2.11.3.29, `qti-member`); "If the sub-expression is NULL then the qti-not
operator also results in NULL" (§2.11.3.35). A NULL condition skips the `qti-response-if`
(§5.117), so the `qti-response-else` runs.

**Spec-toets** (niet indienen):
- `info§2.11.3.29#OpMember`, `info§2.11.3.35#OpNot`, `info§2.11.3.10#OpAnd` en
  `info§5.117#Data_ResponseIf`, letterlijk geciteerd.
- Spec-afwijking.
- Gevonden door de verschiltest met next.97: in de voorbeelden geeft
  `interactionMixSaxonyV3/Choicemultiple_871212949.xml` zonder antwoord drie
  feedback-identifiers in `FEEDBACKMODAL`, waar die NULL hoort te blijven. Het item gebruikt
  `qti-and(qti-not(qti-member(…, RESPONSE)))`. In 9.6.2 viel dat verschil weg achter issue 14.
- De melding "qti-member met een NULL-operand" klopte niet helemaal. Met `qti-is-null`
  rond `qti-member` is te zien dat de player daar NULL geeft; de fout zit in `qti-not`.
  `qti-and` met NULL gaat wel goed.
- Verdict `not-of-null-is-true` in `packages/preview-citolab/src/engine-diff/known-differences.json`.
- Minimale items: `/home/mark/qti3-work/spec-analist/repro/items/19-*.xml`, geldig tegen
  `imsqti_asiv3p0p1_v1p0.xsd` (onze validator).

### 20. `processResponse()` throws on `qti-match` when the second operand is NULL, and gives `false` when the first is

Found by model-dev (2026-12-19) in the engine comparison (`interactionMixSaxonyV3/Choicesingle_853928446.xml`
with no answer), reduced to a minimal item with the player in jsdom (9.6.2; not run in a browser and
not run in 10.0.0-next.97).

**Item:** a text entry (`RESPONSE`, single string, correct response `a`, `SCORE` float default 0).
The response processing is `qti-response-if` on
`<qti-match><qti-base-value base-type="string">a</qti-base-value><qti-variable identifier="RESPONSE"/></qti-match>`,
setting `SCORE` to 1. No answer is given.

**What happens:** `processResponse()` throws "Cannot read properties of null (reading 'toString')"; `SCORE` stays `0`
and no later rule runs. In `QtiMatch.match` (qti-match, `dist/chunk-V3NKEAQY.js`, 9.6.2) only the first
operand is tested for `null` (`if (valueToMap.value === null) return false`), then
`correctValueInfo.value.toString()` is called on the second. With the operands the other way round
(`qti-variable`, then `qti-base-value`) nothing is thrown, and the result is `false`, so `SCORE` is `0`
and a following `qti-not` of it is `true`.

**What we expected:** a NULL operand gives NULL, whichever operand it is: "If either sub-expression
is NULL then the operator results in NULL" (§2.11.3.28). The `qti-response-if` is then skipped
(§5.117) and no error is thrown.

**Spec-toets** (niet indienen):
- `info§2.11.3.28#OpMatch` en `info§5.117#Data_ResponseIf`.
- Spec-afwijking. De 'false' bij NULL als eerste operand verandert de uitkomst pas onder een `qti-not`
  (zie issue 19).
- Zelfde oorzaak voor `qti-correct` zonder correct response (issue 18): de tweede operand is `undefined`.
- Minimale items en wat de player ermee doet: `packages/preview-citolab/src/engine-diff/repro/null-operand.json`
  (en `repro.test.ts`, die dat vastlegt: de test faalt als de player het herstelt).

### 21. `qti-not` of the boolean `false` gives `false`

Found by model-dev (2026-12-19): the item `towns.xml` (QTI 2.1 sample, converted) scores a wrong answer
differently. Reduced to a minimal item with the player in jsdom (9.6.2; not run in 10.0.0-next.97,
where issue 16 is said to be fixed for `qti-variable` as a condition).

**Item:** a text entry; outcome `A` (boolean, single). The response processing sets `A` to `false` with
`<qti-set-outcome-value identifier="A"><qti-base-value base-type="boolean">false</qti-base-value></qti-set-outcome-value>`,
then a `qti-response-if` on `<qti-not><qti-variable identifier="A"/></qti-not>` sets `F` (multiple
identifier) to `z`.

**What happens:** `F` stays NULL. The same with `<qti-not><qti-base-value base-type="boolean">false</qti-base-value></qti-not>`
(no variable involved), and when `A` has a default value `false` instead of being set. In the same
item `qti-match(qti-base-value boolean false, qti-variable A)` is `true` as it should be, and
`qti-response-if` on `qti-variable A` runs its rules for `false` (issue 16, 9.6.2).
`QtiNot.getResult` (`dist/chunk-V3NKEAQY.js`, 9.6.2) is `return !expression.calculate()`; the value of a
boolean expression is the text `"false"`, which is truthy, so its negation is `false`.

**What we expected:** `true`. "The result is a single boolean with a value obtained by the logical
negation of the sub-expression's value" (§2.11.3.35); the rules of the `qti-response-if` then run (§5.117).
`and(not A, not B)` and `or(not A, not B)` are wrong in the same way, which is what the last
`qti-response-else-if` of `towns.xml` uses.

**Spec-toets** (niet indienen):
- `info§2.11.3.35#OpNot` (aanhaling vergeleken met `spec/docs/info.html`) en `info§5.117#Data_ResponseIf`.
- Spec-afwijking, zelfde familie als issue 16 en 19 (de tekst `"false"` telt als waar).
- Verdict `else-if-after-not-of-false` in `known-differences-qti2.json` (eerder met een onjuiste
  oorzaak, de else-if-keten; die is niet de oorzaak).

### 22. A rubric block whose `view` lists several audiences is hidden from all of them

Found by ontwerper-a (2026-12-22) while fixing the item preview (adapter note 5). Run in a bare page
with only the player (`cdn/index.js` and `dist/item.css`), 9.6.2 and 10.0.0-next.99, in Chromium
and WebKit (Playwright 1.65.1); all four give the same result. The item is valid against
`imsqti_asiv3p0p1_v1p0.xsd` (Xerces).

**Item:** four blocks in the item body, with `view="candidate"`, `view="candidate tutor"`,
`view="tutor candidate"` and `view="scorer"` (`repro/view-list.json`). The item is placed in
`<qti-item view="candidate">` (also: no `view` on `qti-item`, and `view="scorer"`).

**What happens:** with `qti-item view="candidate"` (or no `view`, which defaults to it) only the block
`view="candidate"` is shown; `candidate tutor` and `tutor candidate` stay `display: none`. With
`view="scorer"` only `scorer` is shown. `ItemViewMixin` (`qti-item`) and `TestViewMixin`
(`qti-test`) both mark a block with `element.getAttribute("view") === this.view`; `item.css` hides
every `[view]` without the class `show`. 10.0.0-next.99 has the same comparison.

**What we expected:** the blocks `candidate tutor` and `tutor candidate` shown to a candidate. The
`view` of a rubric block is "a list from an enumerated value set" (§5.120.2; the same for a test's
rubric block, §5.160.1), and the XSD types it as `xs:list` of the view enumeration.

**Spec-toets** (niet indienen):
- `info§5.120.2` en `info§5.160.1` (aanhaling vergeleken met `spec/docs/info.html`).
- Spec-afwijking. Het verschil is in de UI zichtbaar: een blok voor leerlingen en begeleiders
  verdwijnt.
- Wij werken eromheen: de item-preview markeert de blokken zelf (`applyView`), de test-preview
  geeft de player een kopie waarin zo'n lijst alleen `candidate` noemt (`narrowViews`); beide in
  `packages/preview-citolab/src/view.ts`. What happened noemt de blokken die niet getoond worden.
  `repro.test.ts` faalt als de player het herstelt.

### 23. A graphic interaction whose picture is an `object` throws, and its areas never appear

Found by ontwerper-a (2026-12-24) in the walkthrough of the QTI 2.x corpus: *Airport Locations*,
*Low-cost Flying*, *UK Airports* and the 2.1 `hotspot`, `graphic_associate` and `position_object`.
QTI 2.x writes the picture of a graphic interaction as `object` (the 2.2 XSD allows nothing
else), and the conversion keeps it. QTI 3.0 still allows `object`, `img` and `picture` there (the
XSD `HotspotInteractionDType`; Information Model 3.0.1 §5.68.5 `imageSelection`), but marks
`object` as deprecated; the same sentence is in §5.60.7, §5.61.4, §5.108.3, §5.128.3 and impl
§3.2.6. Run in a bare page with only the player (`cdn/index.js` and
`dist/item.css`), 9.6.2 and 10.0.0-next.106, Chromium and WebKit
(`/home/mark/qti3-work/ontwerper-a/repro23/`): with `img` both hotspots are placed in all four;
with `object` none is placed in all four, and 9.6.2 also throws. Concept C6 in
`externe-meldingen.md`.

**What happens:** `findGraphic` takes `img, object[type^="image"]`, but `positionShapes` and
`graphicSize` get the graphic from `this.querySelector("img")`, and
`QtiPositionObjectInteraction.firstUpdated` reads `qti-position-object-interaction>img`. With an
`object` that is null: "Cannot read properties of null (reading 'getAttribute' | 'naturalWidth' |
'addEventListener')". The picture shows, but the areas or the object to drag do not.

**What we expected:** the areas placed on the picture, as with `img`. Because `object` is
deprecated, a player that does not place it breaks no MUST; throwing on valid content is still
bad behaviour (9.6.2). Concept C6 asks for this softer reading.

**Spec-toets** (niet indienen):
- Information Model 3.0.1 §5.68.5 (`imageSelection`: `object` deprecated, niet verwijderd) en de
  XSD `HotspotInteractionDType`; spec-toets van de spec-analist bij C6 in `externe-meldingen.md`.
- Voor ons (ontwerpkeuze lead en eigenaar qti-import, geen spec-plicht): de 2.x-import kan een
  `object` met `type="image/…"` omzetten naar `img`; dan is stap 4 voor geïmporteerd werk niet nodig.
- Spec-afwijking, zichtbaar in de UI: de vraag lijkt goed, maar er is niets aan te klikken.
- Wij werken eromheen: `adaptForPlayer` geeft de player in de kopie een `img` met hetzelfde bestand,
  dezelfde maat en de tekst als `alt` (`packages/preview-citolab/src/adapt.ts`, stap 4). De preview
  zegt dat in de notitie boven de vraag. E2e `preview-graphic-object.spec.ts`.

### 24. A pre-condition inside a nonlinear part is applied when the part is entered from the one before

Found by ontwerper-a (2026-12-24) in the walkthrough of Try the test with branch rules (H3): a test
whose third part is nonlinear, with a section whose pre-condition is false. The editor shows the
section, the player skipped it and, with nothing after it, ended the test. Run in a bare page with
only the player (`cdn/index.js` and `dist/item.css`), Chromium and WebKit
(`/home/mark/qti3-work/ontwerper-a/repro24/`, XSD-valid): a linear part with one item, then a part
with section S1 (pre-condition `false`, item a) and S2 (item b). From the first item the host calls
`navigateTo('item', 'a')`:

| | nonlinear part | linear part (control) |
| --- | --- | --- |
| 9.6.2 | skips a, shows b | skips a, shows b |
| 10.0.0-next.106 | shows a | skips a, shows b |

Inside one nonlinear part (no part before it) both versions show a. So 9.6.2 applies the rule on
the way into the part; next.106 no longer does.

**What we expected:** a shown, as next.106 does: "Pre-conditions and branch rules are only
applicable to parts of the test that are navigated in linear mode. In nonlinear mode they are
ignored." (Information Model 3.0.1 §2.8.3; for a section also §4.2.9, for an item ref §5.6.8.) A
pre-condition of the part itself (§5.159.7) still counts.

**Spec-toets** (niet indienen):
- Spec-analist (2026-12-24): citaten en paragrafen kloppen met Information Model 3.0.1: §2.8.3
  letterlijk, sectie §4.2.9 en item-ref §5.6.8 ("in nonlinear mode, pre-conditions are ignored"),
  het deel zelf §5.159.7 zonder die uitzondering. De controlekolom klopt: in een lineair deel hoort
  a overgeslagen te worden (§2.8.3.1). 9.6.2 wijkt af, next.106 volgt de spec.
- Een melding is niet nodig, omdat next.106 het oplost; concept C7 in `externe-meldingen.md` alleen
  voor als 9.x nog onderhoud krijgt (`gh search issues`: geen dubbele melding).
- De omweg mag weg zodra we op 10.0 staan; `test-preview-rules.spec.ts` moet dan zonder de omweg
  blijven slagen.
- Niet getest: of 9.6.2 hetzelfde doet bij gewoon Next op het laatste item van het deel ervoor (de
  repro gaat via `navigateTo`, zoals onze adapter); voor de conclusie maakt het niet uit.
- Wij werken eromheen: `dropRulesOfNonlinearParts` (`packages/preview-citolab/src/adapt.ts`) haalt
  de pre-conditions en branch rules binnen een nonlineair deel uit de playerkopie. De preview zegt
  dat in de kaart *Players can differ*. E2e `test-preview-rules.spec.ts`.

---

## De kop van elk item

```xml
<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"
  identifier="example" title="example" adaptive="false" time-dependent="false" xml:lang="en">
  <!-- the fragment of the issue -->
</qti-assessment-item>
```

## Kleinere waarnemingen, geen issue

Deze horen eerder in een vraag aan Citolab dan in een melding:

- `qti-catalog-info` wordt als gewone tekst onder de vraag getoond.
- `processResponse()` geeft `true` terug bij een antwoord onder `min-choices` (en scoort de
  poging) en `false` bij een antwoord boven `max-choices`.
- `shuffleInteractions()` zonder seed geeft telkens dezelfde volgorde.

- **Een float in een integer-outcome** (verschiltest; `choice_ruby.xml`).
  - Met `SCORE` als integer en `match_correct` geeft de player `1`. Hij zet de float stil om.
  - De spec zegt bij `qti-set-outcome-value`: "floating point values can not be assigned to integer
    variables and vice-versa. The truncate, round or integerToFloat operators must be used"
    (`info§6.39.4`, ook `info§5.130`).
  - Het item is dus ongeldig. Wat een engine dan moet doen, laat de spec open. Onze engine weigert
    de toewijzing met een melding (ADR 0018). Geen issue.
- **`map_response` zonder `qti-mapping`** (`slider-1.xml`).
  - De player geeft `0`, onze engine NULL met een melding.
  - De mapping "must have been declared" (`info§2.11.1.5`). Het item is ongeldig, en wat een engine
    dan doet laat de spec open. Geen issue.
- **Een single-waarde in een multiple-outcome** wordt bij ons een container van één waarde. Dat is
  onze eigen keuze (ADR 0018, aanvulling 2026-12-19), geen fout van de player en geen issue.

**Spec-toets bij de kleinere waarnemingen** (spec-analist):
- **`qti-catalog-info` als gewone tekst.** Dit is eigenlijk een spec-punt. Catalogi bevatten inhoud
  "that is presented to candidates based on their candidate profile (PNP) requirements"
  (`impl§3.1.1.9`, uitgewerkt in `impl§5`). Alles zichtbaar tonen gaat daartegen in.
  Het kan een issue worden als we het met een klein item laten zien.
- **`true` onder `min-choices`.**
  - Dat mag. `validate-responses` staat standaard op false. Dan "invalid responses may be
    accepted" (`info§7.19.7#DerivedCharacteristic_ItemSessionControl.Attr_validate-responses`).
  - Ook `min-choices` zelf (`info§5.30.3#DataCharacteristic_ChoiceInteraction.Attr_min-choices`)
    eist geen weigering.
  - Dat het onder `min-choices` `true` geeft en boven `max-choices` `false`, is inconsistent. Het
    is wel geen schending. Hooguit een vraag.
- **`shuffleInteractions()` zonder seed geeft telkens dezelfde volgorde.**
  - De spec zegt dat de player "must randomize the order in which the choices are initially
    presented" (`info§5.30.1#DataCharacteristic_ChoiceInteraction.Attr_shuffle`).
  - Seeds kent de spec niet. Een vaste volgorde voor elke sessie is moeilijk "randomize" te noemen.
  - Het is een vraag, tenzij blijkt dat de echte sessie wel schudt.

## Adapter notes

Added by ontwerper B (step 11), 2026-12-04. These came up in the step 11 prototype (variant B). They
are **not issues**: the app (the preview adapter) has to handle them itself. Each was checked again
in a bare page with only the player (`cdn/index.global.js` and `dist/item.css`), in Chromium 159 and
WebKit 27.2.

1. **Label of a text entry.** This is issue 3. Until it is fixed, the adapter copies `aria-label`
   from `qti-text-entry-interaction` to the `<input>` in its shadow root after every render. For
   `aria-labelledby` it copies the text of the referenced element, since an ID reference does not
   cross the shadow boundary.
2. **Contrast of the end-attempt button.** In the prototype axe once reported `color-contrast` on
   `qti-end-attempt-interaction` › `button[part="button"]`, in WebKit in dark mode only, after a
   series of steps. It could not be reproduced with a minimal item: in a bare page the button is
   black on grey (`rgb(192,192,192)` in WebKit, `rgb(239,239,239)` in Chromium), in light and dark,
   and axe reports nothing. It is not an issue. The adapter still sets the button in the app's own
   colours, so that it follows the app's theme:
   `qti-end-attempt-interaction::part(button) { color: …; background: …; border: 1px solid …; }`.
3. **Shuffling is the caller's job.** `qtiTransformItem().parse(xml).htmlDoc()` never shuffles, also
   with `shuffle="true"`: four renders give `abcde`, and so does `item-container`.
   - Only `shuffleInteractions(seed)` shuffles. It keeps the `fixed` choices in place.
   - The same seed gives the same order. For five choices with `e` fixed: seed 0 gives `cbade`,
     1 `abdce`, 2 `bacde`, 3 `adcbe`, 4 `adbce`.
   - Without a seed the result is the same as seed 0 (see "Kleinere waarnemingen").

   So the adapter calls `shuffleInteractions(seed)` itself. It draws a new seed per session, and per
   "Shuffle again" in the preview. It keeps the seed with the session, so that review and
   solution show the same order. Some seeds can give the original order for a given item. A preview
   that says "shuffled" should check that and take the next seed.
   (Correction to the step 11 variant B rationale: "seed 1 gives the original order" held only for
   that one item.)
4. **The text entry swallows every key.** While the focus is in the `<input>` of
   `qti-text-entry-interaction`, no `keydown` bubbles out of the player: no letters, and also no Tab,
   Esc, Ctrl+Enter or F8. A listener on `document` or `window` in the bubble phase gets nothing.
   - Listeners in the capture phase of `window` get every key.
   - A focused `qti-simple-choice` lets every key bubble.
   - This is probably deliberate, so that typing an answer does not trigger the host's shortcuts.

   The adapter registers its own shortcuts (submit, leave the preview, next problem) with
   `window.addEventListener('keydown', …, true)`. It also leaves plain typing keys alone while the
   focus is in a player input. Whether this should be documented is a question for Citolab, not an
   issue.
5. **A block with `view` stays hidden until someone marks it.** The stylesheet of 9.6.2 hides
   every `[view]:not(qti-item)` and shows it only with the class `show`. Only `qti-item` (its
   `ItemViewMixin`, from its own `view` property) and `qti-test` (`sessionContext.view`, default
   `candidate`) set that class. The item preview places the transformed item without `qti-item`,
   so a `qti-rubric-block view="candidate"` stayed hidden as well (walkthrough Instructions
   2026-12-22, B1). That was the adapter's part: it gave no audience. `applyView()` in
   `packages/preview-citolab/src/view.ts` now marks the blocks for `candidate` and reports the rest
   for What happened; e2e `preview-rubric-view.spec.ts` fails on b469f4d and passes with it.

   A second fault is the player's: `view` is compared as a whole, so `view="candidate tutor"` is
   hidden from a candidate (issue 22). `applyView()` reads the list itself; the test preview gets a
   copy in which such a list names `candidate` alone (`narrowViews()`).
