# 0018 — Interpretaties van de expressietaal voor de RP-engine

Datum: 2026-11-26 · Status: besloten (spec-analist, op vragen van de conformance-tester)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
De conformance-tester legde 80 interpretatievragen voor uit de response-processing-testgevallen
(`packages/conformance/rp-cases`). De bron is het ASI Information Model 3.0, §2.11 (Expressions) en
de klassebeschrijvingen in §5–7. Waar de spec iets zegt, volgen we de tekst. Waar ze niets zegt,
kiezen we zelf, en dat staat er dan uitdrukkelijk bij ("spec zwijgt"). Zo'n keuze is voor ons
bindend, maar een andere player kan anders werken.

Algemene lijn voor wat de spec niet regelt:
- **NULL voor onbepaalbare uitkomsten.** NaN, oneindig waar een eindig getal verwacht wordt,
  delen door nul en waarden buiten het domein worden NULL. Zo werken de expliciete regels voor
  `qti-divide`, `qti-power`, `qti-round-to` en `qti-math-operator` ook.
- **IEEE 754 voor ordening.** Oneindig ordent als in IEEE 754 (`+INF` > elk eindig getal).
- **Exacte vergelijking.** Waarden worden zonder normalisatie vergeleken; tolerantie gaat via
  `qti-equal`.
- **Statisch ongeldig = validatiefout.** Een waarde die de spec verbiedt (bijv. `figures="0"` bij
  significantFigures) is een validatiefout; als de engine het toch tegenkomt, wordt het NULL.

## Besluiten per vraag

| Nr. | Onderwerp | Besluit | Grond |
|---|---|---|---|
| 1 | `qti-any-n` min=1 max=1 over {true, NULL} | **NULL**: de NULL kan true zijn en dan wordt max overschreden, dus de uitkomst is niet te bepalen | `info§2.11` (2.11.3.1) "NULL indicates that the correct value cannot be determined" |
| 2 | `qti-contains` bij ordered | **Aaneengesloten** deelreeks: [A,B,C] bevat [A,C] niet | "strict sub-sequence" (2.11.3.17); de voorbeelden passen bij beide lezingen, wij kiezen de strikte |
| 3 | `qti-duration-gte` 9.9999 vs 10 | **false**: exacte vergelijking van de opgeslagen (al afgekapte) waarden | spec zwijgt over de resolutie; de afkapping zit in de waarde zelf (`info§2.2.2#Variables`) |
| 4, 62 | Afronden van een negatieve 5 bij `qti-equal-rounded` en `qti-round-to` | **Weg van nul**: -2.5 → -3 | De regel werkt op cijfers ("the nth digit is increased by 1"), dus op de absolute waarde (2.11.3.43). Let op: `qti-round` werkt anders (-6.5 → -6, 2.11.3.37) |
| 5 | `figures="0"` bij significantFigures | Validatiefout (EXPR-04); de engine geeft **NULL** | `info§5.47.2` "must be a non-zero positive integer" |
| 6 | `qti-equal-rounded` INF met INF | **true**; NaN geeft NULL | analoog aan `qti-round-to`, waar INF INF blijft |
| 7–10 | Scheidingsteken van twee tolerantiewaarden | **Witruimte** (`"0.5 2"`); bij lezen ook een komma accepteren, schrijven altijd met spatie | spec zwijgt; het XSD-type is één string. Witruimte is de XML Schema-lijstconventie en de vorm uit QTI 2.x |
| 11 | Relatieve tolerantie met negatieve x | Het interval loopt van het kleinste naar het grootste van de twee grenzen; `include-lower-bound` hoort bij de numeriek laagste grens. x=-100, t=10, y=-95: **true** | de formule in `info§5.46.2` geeft een omgekeerd interval; wij lezen de bedoeling |
| 12 | Grensvlaggen bij exact | **Genegeerd**; gelijke waarden zijn gelijk (true) | de vlaggen horen bij het tolerantie-interval (`info§5.46.3`) |
| 13 | `qti-equal` INF = INF | **true** | IEEE 754 |
| 14 | `qti-equal` met NaN | **NULL** | algemene lijn (NaN → NULL, zoals bij round/truncate/math-operator) |
| 15 | Exact 0.1+0.2 vs 0.3 | **false**: de binaire doubles worden exact vergeleken | "numerically equal"; voor afrondingsfouten is er tolerantie |
| 16 | Hoofdletters in `field-identifier` | **Hoofdlettergevoelig**: 'Count' vindt 'count' niet → NULL | identifiers zijn NCNames en altijd hoofdlettergevoelig |
| 17 | `qti-field-value` op een NULL-record | **NULL** | NULL-propagatie, zoals bij alle operatoren |
| 18, 28 | gcd/lcm met negatieve getallen | Op de **absolute waarden**: gcd(-12,18) = 6, lcm(-4,6) = 12 | spec zwijgt; wiskundige conventie (gcd en lcm zijn niet negatief) |
| 19 | gt/gte/lt/lte met INF | **IEEE-ordening** | algemene lijn |
| 20 | gt/gte/lt/lte met NaN | **NULL** | algemene lijn |
| 21 | `qti-index` n ≤ 0 | Letterlijke n < 1: validatiefout (EXPR-04). Bij uitvoering, ook als n uit een variabele komt: **NULL** | "n must be a positive integer" (2.11.3.6) |
| 22–25, 35 | Punt precies op de rand van een gebied (`qti-inside`, area mapping) | **Binnen** (rand telt mee), voor rect, circle, ellipse en poly, ook op een hoekpunt | spec zwijgt; we kiezen de ruime lezing, zodat een klik op de rand niet "mis" is |
| 26 | `qti-inside` met shape default | **true** voor elk punt (default = het hele gebied); `coords` is verplicht in de XSD en wordt genegeerd. De editor schrijft `0,0,100%,100%` | `info§8.29#Enumerated_ShapeEnum` (default = hele afbeelding), ADR 0011/COORDS-01 |
| 27 | String met alleen een spatie bij `qti-is-null` | **Niet leeg** (false): alleen de lege string telt als NULL | "empty strings" (2.11.3.34); er wordt niet genormaliseerd |
| 29, 61, 74, 75 | Grenzen van integer | **Geen 32-bitgrens**: base-type integer is de integer-primitive (xs:integer, onbegrensd). Onze engine rekent exact binnen ±(2^53−1); een resultaat daarbuiten is **NULL**. De testverwachtingen 9999900000, 4294967296, -2147483649 en 2147483648 kloppen dus | `info§8.13#Enumerated_BaseTypeEnum` ("integer primitiveType"); `Int` geldt alleen voor enkele attributen. De grens van 2^53 is onze implementatiekeuze |
| 30, 31 | `qti-lookup-outcome-value` met een NULL-bron | **Geen treffer**: de `default-value` van de tabel wordt gebruikt, en zonder default wordt het NULL (match: OUT='uri'; interpolation: OUT=-1.0) | `info§5.90.1`/`§5.78.1` "used when no matching table entry is found" |
| 32 | Twee punten in de overlap van A1 (eerst) en A2 | Elk punt hoort bij het **eerste** gebied dat het bevat; elk gebied telt één keer: **2.0** | `info§7.4#Derived_AreaMapEntry` (de eerste heeft voorrang) en 2.11.1.6 (elk gebied één keer) |
| 33 | `default-value` bij area mapping met een punt buiten alle gebieden | **Per punt** buiten alle gebieden één keer default-value; dezelfde punten tellen één keer: 2 + 0.5 = **2.5** | analoog aan mapping: default "when no explicit mapping for a source value is given" (`info§5.88.3`) |
| 34, 37, 38, 79, 80 | `lower-bound`/`upper-bound` bij single | **Alleen bij containers**; een single-waarde geeft de gemapte waarde onbegrensd (5.0, resp. -5.0) | `info§5.88.1/5.88.2` ("for the result of mapping a container") en 2.11.1.5 ("simply the mapped target value") |
| 36, 41 | `qti-map-response`/`-point` bij een NULL-respons of lege container | **NULL**. De standaardtemplates vangen dat zelf af met `qti-is-null`; de editor genereert die vorm ook | spec zwijgt; NULL-propagatie. Templates: `spec/rptemplates/map_response*.xml` |
| 39 | Hoofdletterongevoelige mapping, 'abc' en 'ABC' in één container | Elke **map-entry** telt hoogstens één keer: **2.0** | "counted once only" (2.11.1.5), toegepast per treffer; zo werkt ook area mapping |
| 40 | `case-sensitive` bij base-type identifier | Geldt **alleen voor string**; identifiers zijn altijd hoofdlettergevoelig: 'abc' ≠ 'Abc' → default 0.0 | `info§7.21.3` ("map-entry string") |
| 42 | `qti-match` op records | **Toegestaan** als beide records zijn; gelijk als ze dezelfde velden met gelijke waarden (en gelijke base-types) hebben, ongeacht de volgorde: **true** | records hebben geen base-type; "same value" (2.11.3.28) |
| 43 | `log` | **Grondtal 10**; `ln` is het natuurlijke logaritme | beide namen bestaan naast elkaar (`info§5.91.1`) |
| 44 | Bereik van `acot` | acot(x) = atan(1/x), acot(0) = π/2: acot(-1) = **-π/4** | spec zwijgt; zelfde definitie als asec = acos(1/x) en acsc = asin(1/x) |
| 45 | atan2(+0, +0) | **0** | de atan2-regels in 2.11.3.39 volgen de gebruikelijke IEEE-definitie; die geeft 0 |
| 46, 47 | sin(NaN), sin(INF) | **NULL** | "outside the natural domain … NULL" (2.11.3.39) |
| 48 | exp(1000) | **NULL** (buiten het float-bereik) | analoog aan divide/power |
| 49 | floor/ceil/signum van INF | floor/ceil(±INF) = **±INF**, signum(±INF) = ±1 | analoog aan round/truncate (2.11.3.37–38), zie 63 |
| 50 | tan(π/2) met een double | De **grote eindige waarde** (≈1.6e16) is juist | er wordt met doubles gerekend; de INF-regel geldt alleen als tan echt INF oplevert |
| 51, 53 | min/max met INF | **Gewone float**: min = 5.0, max = INF | IEEE-ordening |
| 52, 54 | min/max met NaN | **NULL** | "not a numerical value → NULL" (2.11.3.13–14) |
| 55 | `qti-pattern-match` verankerd? | **Ja, de hele string** moet passen | het regex-dialect is XML Schema Appendix F, en daar zijn patronen impliciet verankerd |
| 56 | `^abc$` op 'abc' | **false**: `^` en `$` zijn in XML Schema-regex gewone tekens | XML Schema Part 2, Appendix F. De editor waarschuwt bij `^`/`$` in een pattern-mask of pattern |
| 57 | 2^-1 | **0.5** (het resultaat is float) | 2.11.3.30 "result is a single float" |
| 58 | 0^0 | **1** | spec zwijgt; gangbare conventie van pow |
| 59 | 0^-1 | **NULL**: oneindig valt buiten de float-waardenset | 2.11.3.30 "outside the value set defined by float (not including positive and negative infinity) → NULL" |
| 60 | (-8)^0.5 | **NULL** | algemene lijn (NaN) |
| 63, 76, 77 | round/truncate van ±INF | **±INF**, zoals de spec zegt. Een integer-outcome kan ±INF dus bevatten als resultaat van deze operatoren. Voor de 1EdTech-lijst: inconsistent met het integer-type | 2.11.3.37–38 (letterlijk) |
| 64, 65 | Integer aan float toekennen (of omgekeerd) | **Statisch ongeldig** (RP-02). Geen runtime-conformancegeval; het testgeval wordt "item ongeldig, validatiefout RP-02". Onze engine voert ongeldige items niet uit | `info§5.130#Data_SetValue` |
| 66, 67 | sampleVariance/sampleSD van één waarde | **NULL** (deling door n-1 = 0) | analoog aan divide |
| 68 | Witruimte bij `qti-string-match` | **Letterlijk** vergelijken: 'Hello ' ≠ 'Hello' | spec zwijgt; geen normalisatie |
| 69 | Hoofdletterongevoelig buiten ASCII | **Unicode-case folding** (volledig): 'ÉCOLE' = 'école' | spec zwijgt; de inhoud is meertalig, alleen ASCII zou fout zijn voor bijv. Frans en Turks |
| 70–73 | Volgorde van de operanden van `qti-substring` | **Eerste = de gezochte deelstring**, tweede = de volledige string | §2.11.3.46 én de klassebeschrijving §5.139 zeggen allebei "the first expression is a substring of the second"; alleen §5.139.2 is vaag |
| 78 | `qti-variable` op een respons met default zonder nieuw antwoord | **De default** (DEF): bij de eerste poging krijgt de respons de default en de kandidaat heeft niets gewijzigd. NULL alleen als het item nooit is geprobeerd (dan draait de RP niet) | `info§2.2.2#Variables` (2.2.2.2) |

## Gevolgen
- Nieuwe regel **EXPR-04** in `spec/rules/catalog.json`: letterlijke attribuutwaarden die de spec
  verbiedt (`figures` 0 bij significantFigures en negatief bij decimalPlaces, `n` < 1 bij
  `qti-index`, `number-repeats` < 1) zijn een validatiefout. Daarnaast een waarschuwing bij `^`/`$`
  in `pattern`/`pattern-mask`.
- De conformance-tester zet per geval `ambiguity.decision` en `decidedBy: ADR 0018`.
- Voor de 1EdTech-lijst (vraag 16): de INF-uitkomst van round/truncate bij integer-resultaat (63/76),
  het omgekeerde interval in de relatieve-tolerantieformule (11), de onduidelijke operandvolgorde in
  §5.139.2 (70–73) en het ontbrekende scheidingsteken voor `tolerance` (7–10).

## Scheidsrechter: principes voor testgevallen en engine (aangevuld na de steekproef)
Bij een verschil tussen de RP-engine en een testgeval beslist de spec-analist. Principes die daarbij
gelden:
1. **Het resultaattype van een operator ligt vast** (`info§2.11#Main2p11`): round, truncate, floor,
   ceil en signum geven integer, ook bij ±INF (vragen 49/63/76/77). Een testgeval moet de outcome
   van dat type declareren; een float-outcome voor een integer-resultaat is een ongeldig item (RP-02),
   geen runtime-geval.
2. **Variabelereferenties in operatorattributen** (figures, n, min, max, step, number-repeats)
   wijzen naar een template- of outcomevariabele, niet naar een responsevariabele
   (`info§2.7#Main2p7`, TPL-02).
3. **Ongeldige items horen niet in de runtimetests**, maar in validatietests op het regel-id.
4. Bij een verschil wordt eerst nagegaan of het geval geldig is (1–3), dan of het overeenkomt met
   dit ADR. Wint het geval, dan past model-dev de engine aan; wint de engine, dan past de
   conformance-tester het geval aan. In beide gevallen wordt het besluit bij het geval vastgelegd
   (`decidedBy`).

### Arbitrages
| Datum | Geval | Besluit | Grond |
|---|---|---|---|
| 2026-11-26 | `qti-variable.json#outcome-without-default` | **Engine wint**: een integer- of float-outcome zonder default begint als **0**, niet NULL; andere base-types beginnen als NULL. Geval aanpassen, en een identifier-geval met NULL toevoegen. | `info§2.2.2#Variables` (2.2.2.3), letterlijk |

## Aanvulling 2026-12-04: `qti-map-response` op NULL, onze engine tegenover `qti-components`

**Vraag** (ontwerper, stap 11): bij een NULL-antwoord geeft `qti-map-response` bij ons NULL. Dat
levert PREV-02 op. De Citolab-player rekent 0. Is dat een echt verschil tussen players, of is een
van de twee fout?

**Wat de spec zegt.**
- `info§7.22#Derived_MapResponse` beschrijft het resultaat voor single ("simply the mapped target
  value") en voor containers ("the sum of the mapped target values"). Een NULL-respons noemt de spec
  niet.
- `default-value` van de mapping geldt "when no explicit mapping for a source value is given"
  (`info§5.88.3`). Een NULL-respons heeft geen bronwaarde.
- `info§2.2.2#Variables`: "Empty containers and empty strings are always treated as NULL values".
  Een lege som (0, daarna `lower-bound`) is dus niet vanzelfsprekend.
- De standaardtemplates `map_response` en `map_response_point` vangen NULL zelf af: "If RESPONSE
  was NULL the SCORE is set to 0.0" (`info§2.5.1#RPTemplate`). Met het template zijn beide players
  het dus eens.

**Besluit.**
1. **Beide lezingen zijn verdedigbaar en geen van de twee is fout.** De spec zwijgt, zoals rij 36
   en 41 hierboven al vastlegden. Ons antwoord blijft NULL.
2. **Het is een echt verschil tussen players.** Volgens ADR 0015 (punt 11) toont de preview dan
   *Players can differ*, met het verschil in de log voor de conformance-tester. Het verschil
   **wordt dus getoond**, niet onderdrukt.
   - Het verschijnt samen met PREV-02 als één melding: "With no answer the score is empty here;
     other players may give 0".
   - De oplossing is dezelfde als bij PREV-02: de vorm van het template (`qti-is-null` → 0). Daarna
     zijn beide players het eens.
3. Dit verschil hoort niet in de Citolab-issues: het is geen fout van `qti-components`.

## Aanvulling 2026-12-19: een single-waarde in een multiple of ordered outcome

**Afwijking van de strikte lezing, met opzet.** `qti-set-outcome-value` (`info§6.39.4`) eist een
passend base-type, maar zegt niets over de cardinaliteit. Onze engine weigerde een single-waarde
voor een multiple- of ordered-variabele (`rp.assignment-type-mismatch`). Het officiële voorbeeld
`feedback_adaptive.xml` zet `FEEDBACK` (multiple) rechtstreeks uit `RESPONSE` (single) en werkt in
de Citolab-player. Wij maken er nu een container van één waarde van, mits het base-type gelijk is
(`rules.ts`, `coerce`; test in `rp.test.ts`). Andersom (een container in een single-variabele) blijft
geweigerd, en een float in een integer-variabele ook (`info§6.39.4`, eerste beginsel hierboven).
Gevonden door de verschiltest met de Citolab-player (`packages/preview-citolab/src/engine-diff`).
