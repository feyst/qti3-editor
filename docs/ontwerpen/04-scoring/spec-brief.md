# Spec-brief ontwerpstap 4 — scoring

Spec-kant van de brief, door de `qti-spec-analist` (2026-11-26). Dit document zegt **wat de UI
moet kunnen**, niet hoe. Bron: ASI 3.0.1-XSD en Information Model (`info`); per onderdeel staat de
`specRef`. Volledige lijst: `spec/coverage/item.json` (declaraties) en
`spec/coverage/rp-expressies.json` (73 elementen: regels en 64 expressies). Regel-id's verwijzen
naar [validatieregels.md](../../validatieregels.md).

Afbakening: outcome processing op **toetsniveau** hoort bij stap 8, maar gebruikt dezelfde
expressietaal; de regel-editor uit deze stap moet daar herbruikbaar zijn. Template processing
(stap 6) idem. Feedback die aan outcomes hangt: stap 5.

## 1. Variabelen: de vier soorten declaraties

Alle variabelen van een item delen één naamruimte (DECL-01); `completionStatus`, `numAttempts`,
`duration` en `QTI_CONTEXT` zijn gereserveerd. Elke declaratie heeft `identifier` en
`cardinality` (single, multiple, ordered, record) verplicht en `base-type` (11 waarden: identifier,
boolean, integer, float, string, point, pair, directedPair, duration, file, uri) behalve bij
record (DECL-02).

| Declaratie | Kinderen | Eigen attributen | specRef |
|---|---|---|---|
| `qti-response-declaration` | `qti-default-value?`, `qti-correct-response?`, `qti-mapping?`, `qti-area-mapping?` | — | `info§5.115#Data_ResponseDeclaration` |
| `qti-outcome-declaration` | `qti-default-value?`, `qti-match-table?` of `qti-interpolation-table?` | `view` (lijst: author, candidate, proctor, scorer, testConstructor, tutor), `interpretation`, `long-interpretation` (URI), `normal-minimum` (default 0.0), `normal-maximum` (≥ 0), `mastery-value`, `external-scored` (externalMachine/human), `variable-identifier-ref` | `info§4.5#Root_OutcomeDeclaration` |
| `qti-context-declaration` | `qti-default-value?` | — | `info§5.34#Data_ContextDeclaration` |
| `qti-template-declaration` | `qti-default-value?` | `param-variable`, `math-variable` (zie stap 6) | `info§5.151#Data_TemplateDeclaration` |

Waarden (`qti-correct-response`, `qti-default-value`): een of meer `qti-value`; bij record
heeft elke waarde `field-identifier` en `base-type` (VAL-01). `qti-correct-response` en
`qti-default-value` hebben elk een optioneel `interpretation`. specRef `info§7.46#Derived_Value`.

Notatie van waarden per base-type (`info§8.13#Enumerated_BaseTypeEnum`): `pair` en
`directedPair` zijn twee identifiers met een spatie (`A B`; bij pair is de volgorde onbelangrijk,
bij directedPair is het *bron doel*), `point` twee gehele getallen (`x y`), `duration` een
getal in seconden, `boolean` `true`/`false`.

Valkuilen:
- **`qti-response-declaration/@identifier` is een XSD-ID** (de andere declaraties niet): hij mag
  niet gelijk zijn aan een element-`id` in het item (IDREF-01).
- **Responsevariabelen beginnen altijd als NULL**; de default-waarde wordt pas bij de eerste poging
  gezet (`info§5.115`). Een default op een response is dus een *voorinvulling* voor de kandidaat,
  geen scoringswaarde.
- **Outcomes worden bij niet-adaptieve items vóór elke response processing teruggezet** naar hun
  default; zonder default is dat **0 bij integer/float** en NULL bij de andere base-types
  (`info§2.2.2#Variables`). Bij adaptieve items worden ze niet teruggezet (zie stap 5).
- **Vaste namen**: de spec raadt `SCORE` (itemscore), `MAXSCORE` en `PASSED` aan; wie die namen
  gebruikt, **moet** `SCORE` en `MAXSCORE` als float en `PASSED` als boolean declareren
  (`info§2.2.2#Variables`, regel OUT-01). Standaardtemplates gaan uit van `SCORE` en `RESPONSE`
  (RPT-01).
- `normal-minimum` heeft in 3.0.1 default 0.0 (zie ADR 0006); `normal-maximum` kan niet negatief
  zijn; `mastery-value` ligt ertussen (OUTCOME-01).
- `view` op een outcome bepaalt wie de waarde in rapportages ziet; tussenwaarden horen `author`
  (`info§4.5.4`).
- `external-scored` + `variable-identifier-ref`: de score komt van buiten (menselijke of
  externe beoordeling). `variable-identifier-ref` is van XSD-type IDREF, dus moet naar een
  bestaand XSD-ID wijzen (in de praktijk een response-declaratie); de spec zegt niet waarnaar
  het moet wijzen (open punt 3).

## 2. Juist antwoord, mapping en area mapping (de "eenvoudige scoring")

- **`qti-correct-response`**: een of meer waarden; bij ordered telt de volgorde. Het mag ook
  "een" goed antwoord zijn in plaats van "het enige" (`info§5.115`). Wordt ook gebruikt om de
  oplossing te tonen.
- **`qti-mapping`** (`info§5.88#Data_Mapping`): `qti-map-entry+` met `map-key`, `mapped-value`
  (verplicht) en `case-sensitive` (**default false**); op de mapping `lower-bound`,
  `upper-bound` en `default-value` (default 0).
- **`qti-area-mapping`** (`info§5.5#Data_AreaMapping`): `qti-area-map-entry+` met `shape`,
  `coords`, `mapped-value`; dezelfde drie attributen. Alleen voor base-type point (MAP-01).

Valkuilen:
- Bij containers telt `qti-map-response` elke **unieke** waarde één keer: {B, B, C} levert
  hetzelfde als {B, C} (`info§2.11#Main2p11`, §2.11.1.5). Bij area mapping telt elk gebied één keer,
  ook als er meerdere punten in liggen.
- `case-sensitive` staat standaard **uit**: een mapping op tekstantwoorden is hoofdletterongevoelig
  tenzij de auteur dat aanzet.
- Overlappende gebieden: het eerste gebied in de lijst wint (`info§7.4#Derived_AreaMapEntry`).
- De gebieden van een area mapping worden bij select point en position object niet aan de
  kandidaat getoond (stap 3); de editor moet ze op de afbeelding kunnen tekenen. Zelfde tekenfunctie
  als de hotspots (open punt 4 van stap 3).
- Mapping op float wordt afgeraden; op file en duration kan het niet (MAP-01).
- Map-keys moeten geldige waarden van het base-type zijn: voor directedPair `bron doel`.

## 3. Response processing: templates of eigen regels

`qti-response-processing` (`info§4.6#Root_ResponseProcessing`) heeft `template` (URI),
`template-location` (URI, lokale kopie) en/of eigen regels.

**Standaardtemplates** (`info§2.5.1#RPTemplate`), canonieke URL
`https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/<naam>.xml`:

| Template | Wat het doet | Eisen (RPT-01) |
|---|---|---|
| `match_correct` | SCORE = 1 als RESPONSE gelijk is aan het juiste antwoord, anders 0 | RESPONSE met correct-response; SCORE float |
| `map_response` | SCORE = 0 bij geen antwoord, anders de mapping | RESPONSE met mapping; SCORE float |
| `map_response_point` | idem met area mapping | RESPONSE base-type point met area-mapping |
| `CC2_match`, `CC2_match_basic`, `CC2_map_response` | Common Cartridge-varianten | idem |

Valkuilen:
- Templates gebruiken de vaste namen RESPONSE en SCORE en werken dus voor **één interactie**.
  Een item met twee interacties heeft eigen regels nodig. Overstappen van template naar eigen
  regels moet de template-inhoud kunnen overnemen (de templates zijn gewone regels; zie
  `spec/rptemplates/`).
- In het wild komen ten minste vijf schrijfwijzen van de template-URL voor (purl en
  www.imsglobal.org/question/qti_v3p0/…, met en zonder `.xml`). De editor moet ze allemaal
  herkennen en schrijft de canonieke vorm (open punt 1).
- Template én eigen regels tegelijk: de eigen regels gelden (RPT-02).
- `match_correct` gebruikt `qti-match`; voor float-antwoorden is dat ongeschikt (EXPR-03), daar
  is een eigen regel met `qti-equal` en tolerantie nodig.

**Eigen regels.** De regels in volgorde (`info§6.39#Abstract_ResponseRuleGroup`):

| Regel | Inhoud |
|---|---|
| `qti-response-condition` | `qti-response-if` (expressie + regels), `qti-response-else-if*`, `qti-response-else?` |
| `qti-set-outcome-value` | `identifier` (outcome) + één expressie |
| `qti-lookup-outcome-value` | `identifier` (outcome met lookup table) + één expressie |
| `qti-exit-response` | stopt de response processing direct |
| `qti-response-processing-fragment` | groepje regels, bedoeld om als apart bestand te beheren (`info§5.118`) |
| `xi:include` | regels uit een ander bestand |

Valkuilen:
- Voorwaarden zijn een enkele boolean (RP-03); **NULL telt als niet waar**: een if met een NULL-
  voorwaarde wordt overgeslagen.
- Bij `qti-set-outcome-value` moet het type exact passen: integer en float worden niet
  automatisch omgezet; daarvoor zijn `qti-integer-to-float`, `qti-round` en `qti-truncate`
  (RP-02, `info§5.130`).
- De volgorde van regels telt; een variabele mag zichzelf gebruiken (SCORE = SCORE + 1).
- Toetsexpressies (`qti-number-*`, `qti-outcome-minimum/-maximum`, `qti-test-variables`) mogen
  niet in item-RP (EXPR-02, RP-01).

## 4. De expressietaal, gegroepeerd voor een regel-editor

64 expressies (content set `set-11`); `qti-sum` accepteert alleen de 44 niet-booleaanse.
Algemeen (`info§2.11#Main2p11`): elke expressie heeft een base-type en cardinality, kan **NULL**
opleveren, en heeft geen bijwerkingen. Bijna alle operatoren geven NULL als een operand NULL is;
uitzonderingen staan erbij. Operanden moeten het juiste type hebben (EXPR-01); de XSD controleert
dat niet. Een visuele editor heeft dus een typesysteem nodig: per blok het resultaattype en per
gat het verwachte type.

Notatie: *n* = aantal operanden; "num" = integer of float; resultaat float tenzij alle operanden
integer zijn ("num→").

### A. Waarden (bladeren, geen operanden)
| Expressie | Attributen | Resultaat / opmerking |
|---|---|---|
| `qti-variable` | `identifier`!, `weight-identifier` (alleen toetsniveau) | waarde van een variabele; op toetsniveau `ITEM.VAR` |
| `qti-correct` | `identifier`! | correct-response van een response; NULL als die er niet is |
| `qti-default` | `identifier`! | default-waarde van een variabele |
| `qti-base-value` | `base-type`! + tekst | constante |
| `qti-null` | — | NULL |
| `qti-math-constant` | `name`! pi/e | float |
| `qti-random-integer` | `min` (0), `max`!, `step` (1) — getal of variabelenaam | integer uit {min, min+step, …} ≤ max |
| `qti-random-float` | `min` (0), `max`! | float |
| `qti-map-response` | `identifier`! | float via de mapping (unieke waarden, §2) |
| `qti-map-response-point` | `identifier`! | float via de area mapping |

### B. Logica
| Expressie | Operanden | Opmerking |
|---|---|---|
| `qti-and` | 1+ boolean | NULL als er NULL is en de rest waar |
| `qti-or` | 1+ boolean | NULL als er NULL is en de rest onwaar |
| `qti-not` | 1 boolean | |
| `qti-any-n` | 1+ boolean; `min`!, `max`! (getal of variabele) | waar als tussen min en max waar zijn; kan NULL zijn |

### C. Vergelijken (resultaat boolean)
| Expressie | Operanden | Attributen / opmerking |
|---|---|---|
| `qti-match` | 2, zelfde type en cardinality | niet voor float (waarschuwing), niet voor duration (EXPR-03) |
| `qti-equal` | 2 num, single | `tolerance-mode` exact/absolute/relative (exact), `tolerance` (1 of 2 getallen), `include-lower-bound`, `include-upper-bound` (true). Het bereik ligt rond de **eerste** operand |
| `qti-equal-rounded` | 2 num | `rounding-mode` significantFigures/decimalPlaces (significantFigures), `figures`! |
| `qti-lt`, `qti-lte`, `qti-gt`, `qti-gte` | 2 num, single | |
| `qti-duration-lt`, `qti-duration-gte` | 2 duration | er is bewust geen lte/gt |
| `qti-string-match` | 2 string | `case-sensitive`! (geen default), `substring` (verouderd) |
| `qti-substring` | 2 string | `case-sensitive`!; waar als de **eerste** in de tweede voorkomt |
| `qti-pattern-match` | 1 string | `pattern`! (XML Schema-regex, of `{variabele}`) |
| `qti-is-null` | 1, elk type | lege container en lege string tellen als NULL; nooit zelf NULL |
| `qti-inside` | 1 point (single of container) | `shape`!, `coords`!; waar als een punt erin ligt |

### D. Rekenen
| Expressie | Operanden | Resultaat |
|---|---|---|
| `qti-sum`, `qti-product` | 1+ num, ook containers | num→ |
| `qti-subtract` | 2 num | num→ |
| `qti-divide` | 2 num | float; NULL bij delen door 0 |
| `qti-power` | 2 num | float |
| `qti-integer-divide`, `qti-integer-modulus` | 2 integer | integer; NULL bij 0 |
| `qti-integer-to-float` | 1 integer | float |
| `qti-round` | 1 num | integer (x.5 naar boven, ook bij negatief: -6.5 → -6) |
| `qti-round-to` | 1 num; `rounding-mode`!, `figures`! | float |
| `qti-truncate` | 1 num | integer (richting 0) |
| `qti-min`, `qti-max` | 1+ num, ook containers | num→ |
| `qti-gcd`, `qti-lcm` | 1+ integer, ook containers | integer (gcd(0,0) = 0, lcm(0,n) = 0) |
| `qti-math-operator` | 1+ num; `name`! (28 functies: sin…atan2, log, ln, exp, abs, signum, floor, ceil, toDegrees, toRadians) | float (signum/floor/ceil integer); NULL buiten het domein |
| `qti-stats-operator` | 1 container num; `name`! mean, sampleVariance, sampleSD, popVariance, popSD | float |

### E. Containers
| Expressie | Operanden | Resultaat |
|---|---|---|
| `qti-multiple` | 0+, single of multiple, zelfde base-type | multiple (NULL's weggelaten; leeg ⇒ NULL) |
| `qti-ordered` | 0+, single of ordered | ordered |
| `qti-container-size` | 1 container | integer; **NULL ⇒ 0** |
| `qti-member` | single + container, zelfde base-type | boolean |
| `qti-contains` | 2 containers zelfde type | boolean; bij ordered als aaneengesloten deelreeks |
| `qti-delete` | single + container | container zonder die waarde |
| `qti-index` | 1 ordered; `n`! (getal of variabele, vanaf 1) | single |
| `qti-random` | 1 container | willekeurige waarde |
| `qti-repeat` | 0+; `number-repeats`! | ordered |
| `qti-field-value` | 1 record; `field-identifier`! | waarde van het veld |

### F. Alleen op toetsniveau (stap 8)
`qti-number-correct`, `-incorrect`, `-presented`, `-responded`, `-selected` (integer),
`qti-outcome-minimum`, `qti-outcome-maximum` (`outcome-identifier`!, `weight-identifier`;
multiple float), `qti-test-variables` (`variable-identifier`!, `weight-identifier`, `base-type`).
Allemaal met de filters `section-identifier`, `include-category`, `exclude-category`. Niet in
item-RP (EXPR-02).

### G. Uitbreiding
`qti-custom-operator` (`class`, `definition`, vrije attributen en kinderen in een andere
namespace). Kan niet door de editor of de preview-engine worden uitgevoerd; lezen en bewaren.

**Variabele in een attribuut.** Bij `min`/`max` (random, any-n), `step`, `figures`, `n`,
`number-repeats` mag een variabelenaam staan in plaats van een getal; bij `pattern` een naam
tussen accolades (TPL-02, `info§2.7#Main2p7`). De regel-editor moet dat per attribuut toestaan.

## 5. Lookup tables op outcomes

`qti-outcome-declaration` kan één lookup table hebben, gebruikt door `qti-lookup-outcome-value`
(RP-02):

| Tabel | Ingang | Entries | specRef |
|---|---|---|---|
| `qti-interpolation-table` (`default-value`) | float/integer/duration | `qti-interpolation-table-entry`: `source-value`! (ondergrens), `include-boundary` (true), `target-value`! | `info§5.78#Data_InterpolationTable` |
| `qti-match-table` (`default-value`) | integer, exacte match | `qti-match-table-entry`: `source-value`! (integer), `target-value`! | `info§5.90#Data_MatchTable` |

Valkuilen:
- De eerste passende entry wint; de volgorde telt. Bij interpolation: de eerste entry waarvan
  `source-value` ≤ de invoer (met `include-boundary`).
- Zonder treffer en zonder `default-value` wordt de outcome NULL.
- **`qti-match-table-entry/@target-value` is in de XSD én het Information Model getypeerd als een
  base-type-*naam*** (`boolean`, `integer`, …), niet als een waarde. Een tabel die 1 → "A" omzet
  is daardoor niet geldig te schrijven (open punt 2).

## 6. Context-declaraties
`qti-context-declaration` (`info§5.34#Data_ContextDeclaration`) declareert variabelen die van
buiten worden gevuld (bijv. door de delivery engine) en in alle processing leesbaar zijn. Het
ingebouwde `QTI_CONTEXT` is een record met `candidateIdentifier`, `testIdentifier` en
`environmentIdentifier` (alle string) en hoeft niet gedeclareerd te worden. Een item mag daarvan
afhankelijk scoren (bijv. per toets anders). Ook PCI's lezen contextvariabelen (PCI-01).

## Validatieregels die deze stap raakt
DECL-01, DECL-02, VAL-01, MAP-01, RP-01, RP-02, RP-03, EXPR-01, EXPR-02, EXPR-03, RPT-01,
RPT-02, TPL-02, OUTCOME-01, BIND-01 t/m -03, IDREF-01, COORDS-01 (area map entries).

## Open punten
Alle open punten hieronder zijn besloten volgens het advies in [ADR 0014](../../besluiten/0014-spec-onduidelijkheden-ronde-2.md); bij punt 3 met één aanvulling: `variable-identifier-ref` wordt ook als vrij veld getoond, en punt 4 verwijst naar de herstelopslag van ADR 0013.
1. **Canonieke template-URL.** Advies: schrijven als
   `https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/<naam>.xml` (de vorm die het
   Information Model noemt) en zonder `template-location`; bij lezen alle bekende varianten
   herkennen en ongewijzigd bewaren tot de auteur iets aan de scoring wijzigt.
2. **`target-value` van match tables** is een base-type-naam in plaats van een waarde (XSD én
   IM). Advies: de editor biedt match tables niet aan (een interpolation table of een
   response-condition dekt hetzelfde), leest en bewaart ze wel, en we zetten het als spec-fout
   op de lijst voor de opdrachtgever (1EdTech).
3. **`variable-identifier-ref`** (IDREF) op outcomes: waarnaar hij moet wijzen staat niet in de
   spec. Advies: alleen lezen en bewaren, niet aanbieden tot er een praktijkvoorbeeld is.
4. **Regel-editor en typesysteem.** De spec definieert per operator de typen, maar niet hoe een
   editor onvolledige expressies bewaart. Advies: de editor slaat alleen volledige, getypeerde
   expressies op en houdt concepten in het interne model (geen ongeldige QTI op schijf).
