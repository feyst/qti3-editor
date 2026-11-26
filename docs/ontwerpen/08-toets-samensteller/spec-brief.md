# Spec-brief ontwerpstap 8 — toets-samensteller

Spec-kant van de brief, door de `qti-spec-analist` (2026-11-26). Bron: ASI 3.0.1-XSD, Information
Model (`info` §2.8–2.10, §4.2, §4.4, klassebeschrijvingen) en Implementation Guide (`impl` §4).
Volledige lijst: `spec/coverage/toets.json` (27 elementen, 119 attribuutrijen) plus
test-feedback in `feedback.json` en de toetsexpressies in `rp-expressies.json`. Regel-id's verwijzen
naar [validatieregels.md](../../validatieregels.md).

## Opbouw

```
qti-assessment-test  @identifier! @title! @tool-name @tool-version
  qti-context-declaration*  qti-outcome-declaration*  qti-time-limits?  qti-stylesheet*
  qti-rubric-block*  qti-test-part+  qti-outcome-processing?  qti-test-feedback*
qti-test-part  @identifier! @title @navigation-mode! (linear|nonlinear) @submission-mode! (individual|simultaneous)
  qti-pre-condition*  qti-branch-rule*  qti-item-session-control?  qti-time-limits?
  qti-rubric-block*  (qti-assessment-section | qti-assessment-section-ref)+  qti-test-feedback*
qti-assessment-section  @identifier! @title! @visible! @required(false) @fixed(false) @keep-together(true)
  qti-pre-condition*  qti-branch-rule*  qti-item-session-control?  qti-time-limits?
  (qti-adaptive-selection | (qti-selection?, qti-ordering?))?  qti-rubric-block*
  (qti-assessment-item-ref | qti-assessment-section | qti-assessment-section-ref | xi:include)*
qti-assessment-item-ref  @identifier! @href! @required(false) @fixed(false) @category
  qti-pre-condition*  qti-branch-rule*  qti-item-session-control?  qti-time-limits?
  qti-variable-mapping*  qti-weight*  qti-template-default*
```

specRef: `info§4.4#Root_AssessmentTest`, `info§5.159#Data_TestPart`,
`info§4.2#Root_AssessmentSection`, `info§5.6#Data_AssessmentItemRef`,
`info§7.5#Derived_AssessmentSectionRef` (`@identifier`!, `@href`!).

Een toets heeft minstens één test part; een test part minstens één section. Een section mag
leeg zijn volgens de XSD, maar het Information Model eist minstens één kind (`info§2.8#Main2p8`;
TEST-08 en open punt 2).

## 1. Navigatie en indiening (test part)
- **navigation-mode**: `linear` = elk item één keer op volgorde, niet terug; `nonlinear` = vrij
  heen en weer (`info§2.8.2#Main2p8p2`).
- **submission-mode**: `individual` = per item indienen (response processing direct);
  `simultaneous` = alles samen aan het eind van de test part. Bij simultaneous: één poging per
  item, geen feedback tijdens de toets, en geen adaptieve items (TEST-05).
- Bij nonlinear + individual kan een kandidaat onopgeslagen antwoorden achterlaten; de spec
  waarschuwt daarvoor, maar dat is aan de player.

## 2. Secties
- **`visible`** (verplicht, geen default): een onzichtbare sectie is voor de kandidaat niet
  herkenbaar; haar kinderen lijken bij de ouder te horen.
- **`keep-together`** (true): bij schudden van de ouder blijven de kinderen van een
  *onzichtbare* sectie samen. Op zichtbare secties heeft het geen effect.
- **`required`/`fixed`** op secties en item-refs: verplicht in de selectie, resp. niet mee schudden.
- **`qti-assessment-section-ref`** voegt een sectie uit een ander bestand in (root moet
  `qti-assessment-section` zijn); hetzelfde bestand mag vaker worden ingevoegd, maar elke
  verwijzing krijgt een eigen identifier (TEST-04, TEST-07).
- `xi:include` mag ook in een sectie.

## 3. Selectie en volgorde
| Element | Attributen | Werking | specRef |
|---|---|---|---|
| `qti-selection` | `select`! (integer), `with-replacement` (false); vrije extensies | kiest `select` kinderen; een subsectie telt als één | `info§5.129#Data_Selection` |
| `qti-ordering` | `shuffle` (false); vrije extensies | schudt na selectie, `fixed` blijft staan | `info§5.98#Data_Ordering` |
| `qti-adaptive-selection` | `qti-adaptive-engine-ref`! en optioneel `-settings-ref`, `qti-usagedata-ref`, `qti-metadata-ref`, elk met `identifier`! en `href`! | externe CAT-engine bepaalt de volgende items (IMS CAT 1.0) | `info§5.3#Data_AdaptiveSelection`, `info§2.8.4` |

Valkuilen:
- `select` ≥ aantal `required`-kinderen en ≤ aantal kinderen tenzij `with-replacement` (TEST-03).
- `fixed` wordt pas na de selectie toegepast; een vast element kan dus wegvallen als het niet
  `required` is.
- Adaptive selection en selection/ordering sluiten elkaar uit in één sectie (XSD-keuze). Een
  CAT-engine is extern; de editor kan alleen de verwijzingen beheren, niet de selectie simuleren.

## 4. Pre-conditions en branch rules
- **`qti-pre-condition`**: één boolean-expressie op test part, sectie of item-ref; onwaar ⇒
  overslaan.
- **`qti-branch-rule`** (`@target`!): na afloop, als waar, vooruitspringen naar `target`, of
  `EXIT_SECTION`, `EXIT_TESTPART`, `EXIT_TEST` (`info§5.23#Data_BranchRule`).
- Werken alleen in **linear** test parts (op test parts zelf altijd) (TEST-01). Alleen vooruit,
  binnen dezelfde test part voor items/secties; geen cycli (TEST-02). Herhaling gaat via selectie
  met `with-replacement` plus een vroegtijdige exit (`info§2.8.3`).

## 5. Tijd
`qti-time-limits` (`info§7.40#Derived_TimeLimits`): `min-time`, `max-time` (seconden, ≥ 0),
`allow-late-submission` (false). Op toets, test part, sectie en item-ref.
- Tijd van sectie/test part/toets = alle itemsessies **plus** navigatietijd.
- `min-time` op secties en item-refs alleen bij linear (TEST-06).
- De gemeten tijd is in outcome processing beschikbaar als `duration` (toets) en
  `<id>.duration` (test part of sectie). PNP-instellingen (extra tijd) kunnen de limieten
  aanpassen; dat is aan de player.

## 6. Item session control
`qti-item-session-control` (`info§7.19#Derived_ItemSessionControl`) op test part, sectie of
item-ref; het dichtstbijzijnde niveau wint.

| Attribuut | Default | Let op |
|---|---|---|
| `max-attempts` | geen default in de XSD; afwezig = **1** voor niet-adaptieve items; 0 = onbeperkt | genegeerd bij adaptieve items; > 1 betekent dat feedback getoond moet worden |
| `show-feedback` | false | geldt na de laatste poging |
| `allow-review` | true | |
| `show-solution` | false | |
| `allow-comment` | false | |
| `allow-skipping` | true | alleen bij individual (TEST-06) |
| `validate-responses` | false | alleen bij individual; "geldig" = binnen de eisen van de interactie (min/max) |

## 7. Item-refs: gewichten, mappings, template-defaults, categorieën
- **`qti-weight`** (`identifier`!, `value`!, double): toegepast bij het opvragen van een
  item-outcome in outcome processing via `weight-identifier`; het resultaat is altijd float
  (`info§7.50#Derived_Weight`). Alleen voor integer/float-outcomes.
- **`qti-variable-mapping`** (`source-identifier`!, `target-identifier`!): een outcome van het item
  heet in outcome processing anders, zodat `qti-test-variables` uitkomsten van verschillende items
  kan optellen (`info§7.48#Derived_VariableMapping`).
- **`qti-template-default`** (`template-identifier`! + expressie): overschrijft de default van een
  templatevariabele van het item; wordt geëvalueerd vóór de template processing van het item
  (linear) of bij het begin van de test part (nonlinear) (`info§5.152#Data_TemplateDefault`).
- **`category`** (lijst): items groeperen voor `include-category`/`exclude-category` in de
  toetsexpressies.
- Alle verwijzingen moeten in het item bestaan (TEST-07).

## 8. Outcome processing en toetsvariabelen
`qti-outcome-processing` (`info§5.102#Data_OutcomeProcessing`): zelfde vorm als response processing
met `qti-outcome-condition` (if/else-if/else), `qti-set-outcome-value`, `qti-lookup-outcome-value`,
`qti-exit-test`, `qti-outcome-processing-fragment` en `xi:include`.

- Draait **na elke indiening** (per item bij individual, per groep bij simultaneous), na de
  response processing van het item. Toets-outcomes worden **elke keer teruggezet** naar hun
  default (`info§2.9`).
- Item-outcomes ophalen met `qti-variable identifier="ITEMREF.VAR"`, of bij herhaalde items
  `ITEMREF.n.VAR`. Alleen hier mogen de toetsexpressies (stap 4, §4F): `qti-number-correct`,
  `-incorrect`, `-presented`, `-responded`, `-selected`, `qti-outcome-minimum`, `-maximum`,
  `qti-test-variables`, met filters `section-identifier`, `include-category`, `exclude-category`
  (EXPR-02).
- Op toetsniveau mogen ook `qti-context-declaration` en `qti-outcome-declaration` (met lookup
  tables); de regels uit stap 4 gelden (DECL-01, RP-02, OUT-01).

## 9. Test feedback en rubric blocks
- **`qti-test-feedback`** (`info§5.157#Data_TestFeedback`) op toets en test part: `access`!
  (`during` = direct na outcome processing, `atEnd` = aan het eind), `outcome-identifier`!,
  `identifier`!, `show-hide`! (geen default), `title`; inhoud zoals modal feedback, zonder
  interacties.
- **`qti-rubric-block`** op toets, test part en sectie (`TestRubricBlockDType`,
  `info§5.160#Data_TestRubricBlock`): `view`! (lijst), **`use` hier optioneel** (in items verplicht),
  inhoud `qti-content-body` (prompt-achtige inhoud: geen interacties, geen feedback), plus na
  `qti-catalog-info` een los `qti-printed-variable?`. Geen geneste rubric blocks (RUBRIC-01).

## Valkuilen samengevat
1. `visible` (sectie), `navigation-mode` en `submission-mode` (test part), `show-hide` en `access`
   (test feedback) zijn verplicht en hebben geen default.
2. Pre-conditions/branch rules worden in nonlinear stil genegeerd.
3. `max-attempts` afwezig betekent 1, niet onbeperkt.
4. Het **identifier van een item-ref**: het Information Model zegt op één plek dat het gelijk
   moet zijn aan de identifier van het item, en elders dat een item meermaals mag worden
   opgenomen met elk een eigen identifier (open punt 1).
5. Een `.` in identifiers is gereserveerd voor `ITEM.VAR` (TEST-04).
6. Tijden en pogingen gaan over de toets als geheel; een los item kan de editor daar niet mee
   voorvertonen (stap 11).

## Validatieregels die deze stap raakt
TEST-01 t/m TEST-08, EXPR-01, EXPR-02, RP-02, RP-03, DECL-01, DECL-02, OUT-01, RUBRIC-01,
SHOW-01, FB-01, TIME-01, IDREF-01.

## Open punten
Alle open punten hieronder zijn besloten volgens het advies in [ADR 0015](../../besluiten/0015-spec-onduidelijkheden-ronde-3.md).
1. **Identifier van item-ref versus item.** `info§4.1.1` zegt dat bij verwijzing via een item-ref
   beide identifiers gelijk MOETEN zijn; `info§5.6` en `§5.6.5` zeggen dat het identifier van de
   verwijzing geen betekenis buiten de toets hoeft te hebben en dat hetzelfde item meermaals met
   verschillende identifiers mag worden opgenomen. Advies: de editor stelt bij het toevoegen het
   item-identifier voor (voldoet aan beide lezingen), staat afwijken toe met een waarschuwing, en
   bij een tweede opname van hetzelfde item een eigen identifier. Op de vragenlijst voor 1EdTech.
2. **Lege sectie.** De XSD staat een sectie zonder kinderen toe, het Information Model niet.
   Advies: fout in de validatielaag (de editor laat een lege sectie wel tijdelijk toe in het
   model, niet in de output).
3. **CAT (adaptive selection).** De editor kan alleen verwijzingen beheren. Advies: in deze stap
   alleen lezen, bewaren en de vier verwijzingen bewerkbaar maken; geen simulatie.
4. **Extensies in `qti-selection`/`qti-ordering`** (vrije elementen uit een andere namespace):
   lezen en bewaren, niet bewerkbaar.
