# 0037 — EXIT_SECTION op een sectie, en de standaardvorm voor "punten van een sectie" in een sprong

Datum: 2026-11-27 · Status: besloten (spec-analist, op vraag van de lead)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

Bron: `docs/ontwerpen/08-toets-samensteller/variant-c/rationale.md`, bevindingen 1 en 4; variant B
gebruikt dezelfde vorm.

## 1. EXIT_SECTION in een branch rule op een sectie

**Spec.**
- info §5.23.1: "EXIT_SECTION jumps over all the remaining children of the current section to
  the item (or section) immediately following it".
- §2.8.3.2: een branch rule wordt geëvalueerd "after the item, section or part has been
  presented".

Bij een branch rule op een item-ref is "the current section" duidelijk: de sectie waarin het item
staat. Bij een branch rule op een sectie S zegt de spec niet of "current section" S zelf is of de
sectie waarin S staat. **Open.**

**Besluit.** Het is de **omvattende sectie**: de ouder van S.
- De regel wordt pas geëvalueerd als S helemaal is afgenomen. Op dat moment heeft S geen
  "remaining children" meer, dus de lezing "S zelf" zou nooit iets doen.
- EXIT_SECTION op S slaat daarom de rest van de oudersectie over, en de toets gaat verder met wat
  op die oudersectie volgt. Dat is ook de lezing van C ("verlaat de sectie waar deze in zit").
- Staat S direct in het test part (er is geen oudersectie), dan heeft EXIT_SECTION geen
  "current section" om te verlaten.
  - Een player hoort niets te doen, en de toets gaat gewoon verder.
  - De editor biedt EXIT_SECTION daar niet aan, en TEST-02 geeft een warning: "use EXIT_TESTPART
    or a section as target".
- Op de 1EdTech-lijst.

## 2. Standaardvorm: de punten van een sectie in een padregel

**Spec.**
- §2.11.2 en EXPR-02: `qti-test-variables`, `qti-number-*` en `qti-outcome-*` mogen alleen in
  outcome processing staan, dus niet in een `qti-branch-rule` of `qti-pre-condition`.
- §2.9: outcome processing loopt "each time the candidate submits the responses for an item (when
  in individual submission mode)". De test-outcomes worden eerst teruggezet naar hun default, en
  de waarden "may be used … to control the behaviour of subsequent parts through the use of
  pre-conditions and branch rules".

**Lezing.** De vorm van B en C klopt. Een test-outcome die de outcome processing uit
`qti-test-variables` berekent en die de padregel met `qti-variable` leest, is precies het
mechanisme dat §2.9 beschrijft. In een individual part is de waarde actueel na elk ingeleverd
item, en dus ook als de branch rule van de sectie wordt geëvalueerd. In een simultaan part niet:
daarvoor geldt TEST-09 (ADR 0036).

**Standaardvorm** (de editor maakt, gebruikt en ruimt op):

- **Declaratie.** Per sectie S die een padregel gebruikt:
  `<qti-outcome-declaration identifier="SCORE_<S>" cardinality="single" base-type="float"
  view="author">` met `qti-default-value` 0.
  - `view="author"`: een tussenwaarde, niet voor de kandidaat (spec-brief stap 4).
  - Botst de naam met een bestaande identifier, dan komt er `_2`, `_3`, … achter.
- **Outcome processing**, vooraan en vóór de gewone toetsscore:
  ```xml
  <qti-outcome-condition>
    <qti-outcome-if>
      <qti-not><qti-is-null>
        <qti-test-variables section-identifier="S" variable-identifier="SCORE"/>
      </qti-is-null></qti-not>
      <qti-set-outcome-value identifier="SCORE_S">
        <qti-sum><qti-test-variables section-identifier="S" variable-identifier="SCORE"/></qti-sum>
      </qti-set-outcome-value>
    </qti-outcome-if>
  </qti-outcome-condition>
  ```
  - **Waarom de NULL-guard.** Zolang geen item van S een waarde heeft, is de uitkomst van
    `qti-test-variables` NULL ("all NULL values are ignored"). `qti-sum` met NULL geeft NULL
    (§2.11.3.40), en dan zou de padregel `qti-lt(NULL, n)` NULL zijn, dus nooit springen. Met de
    guard blijft SCORE_S op zijn default 0.
  - Sub-secties tellen mee ("Items in sub-sections are included", §7.39.1).
  - Een `weight-identifier` neemt de editor alleen over als de toets gewichten gebruikt.
- **Padregel.** `qti-branch-rule` of `qti-pre-condition` met `qti-variable SCORE_<S>` tegenover
  een `qti-base-value float n`, met `qti-lt`, `qti-lte`, `qti-gt`, `qti-gte` of `qti-equal`.
  - In de sectie staan `qti-pre-condition` en `qti-branch-rule` vóór de kinderen (XSD-volgorde
    van AssessmentSectionDType).
- **Herkennen.** Precies deze declaratie en deze outcome-conditie. Verdwijnt de laatste padregel
  op S, dan ruimt de editor SCORE_S en zijn conditie op. Een afwijkende vorm is "eigen regels" op
  toetsniveau.

**Voorbeeld.** `docs/besluiten/voorbeelden/0037-sectiescore-sprong.xml`: sectie A met drie items;
bij minder dan 2 punten gaat de toets naar sectie C.
- Geldig volgens libxml2 en Xerces, en de regelcatalogus meldt niets.
- Outcome processing met de toetsengine (`runOutcomeProcessing` + `createTestEnvironment`):

  | Stand | SCORE_S_A |
  |---|---|
  | na q01 (1 punt) | 1 |
  | na A met 1+0+0 | 1 (sprong) |
  | na A met 1+1+0 | 2 (geen sprong) |
  | nog niets gemaakt | 0 (guard) |

## Gevolgen
- `spec/rules/catalog.json`: TEST-02 krijgt de warning voor EXIT_SECTION op een sectie die
  direct in het test part staat.
- Vraag 16 in `docs/specs/07-open-vragen.md`: "current section" bij EXIT_SECTION op een sectie.
- model-validatie bouwt de TEST-02-aanvulling.
- De toets-samensteller (stap 8) gebruikt de standaardvorm van §2.
