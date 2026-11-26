# 0029 — Standaard response processing voor items met meer dan één interactie

Datum: 2026-11-26 · Status: besloten (spec-analist, op vraag van de lead)

## Context
De standaardtemplates (`match_correct`, `map_response`, `map_response_point`) kennen alleen de
responsvariabele `RESPONSE` en de outcome `SCORE` (`info§2.5.1#RPTemplate`, RPT-01). Een item met
twee of meer interacties kreeg daarom geen response processing en scoorde niet. AUTH-05 meldt dat
wel, maar de editor moet zelf een werkende vorm schrijven. QTI schrijft geen vorm voor; dit is een
editorkeuze binnen de spec.

## Besluit

### 1. Wanneer welke vorm
- **Template**: precies één interactie, met responsvariabele `RESPONSE`, `adaptive="false"` en
  geen feedbackregels. Dat blijft zoals in ADR 0014 en ADR 0020 §3: de templates werken in elke
  conforme player.
- **Standaardvorm (dit ADR)**: alle andere niet-adaptieve items. Dat zijn items met twee of meer
  interacties, met een andere response-identifier, of met feedback (ADR 0014: zodra er feedback
  bijkomt, wordt een template omgezet naar gelijkwaardige eigen regels, met een melding).
- **Adaptieve items** (`adaptive="true"`) vallen buiten deze vorm. Outcomes worden daar niet per
  poging teruggezet, en de logica (completionStatus, pogingen) is eigen werk (stap 5).

### 2. De standaardvorm
`qti-response-processing` bevat, in deze volgorde:

1. **Nulzetting**: `qti-set-outcome-value SCORE` met `qti-base-value float 0`. Bij niet-adaptieve
   items is dit overbodig, omdat outcomes vóór elke response processing worden teruggezet
   (`info§2.2.2#Variables`). De regel maakt de vorm herkenbaar en onafhankelijk van de default.
2. **Eén `qti-response-condition` per responsvariabele die een sleutel heeft**, in de volgorde van
   de interacties in de item body. De keuze van de regel volgt de templates:

   | Sleutel in de declaratie | Regel (alleen `qti-response-if`, geen else) | Zoals template |
   |---|---|---|
   | `qti-area-mapping` (alleen base-type point) | if `not(isNull(R))`: SCORE := sum(SCORE, `qti-map-response-point` R) | `map_response_point` |
   | anders `qti-mapping` | if `not(isNull(R))`: SCORE := sum(SCORE, `qti-map-response` R) | `map_response` |
   | anders `qti-correct-response` | if `match(R, correct(R))`: SCORE := sum(SCORE, float 1) | `match_correct` |
   | geen van drie | geen regel (AUTH-01 meldt het) | — |

   Een else-tak is niet nodig. SCORE begint op 0, en de templates zetten in de else 0. Bij een
   NULL-respons geeft `qti-match` NULL, wat als onwaar telt. De score is dus gelijk aan die van
   de templates per interactie, opgeteld.
3. **Daarna eventueel de feedbackregels** in de herkenbare vorm van stap 5 (ADR 0014). Die staan
   altijd ná de scoringsregels, zodat feedback op de eindwaarde van SCORE kan reageren.

### 3. Declaraties
- `SCORE`: float, single, `qti-default-value` 0, en `normal-maximum` = MAXSCORE. Dat laatste is
  nodig voor `qti-outcome-maximum` en normalisatie op toetsniveau (ADR 0021).
- `MAXSCORE`: float, single (OUT-01), met als `qti-default-value` de berekende som. Hij wordt niet
  in de RP gezet. Na de terugzetting houdt hij zijn default, dus AUTH-06 meldt niets bij een
  printed variable.
- **Maximum per responsvariabele**:
  - match: 1;
  - mapping of area mapping met `upper-bound`: die `upper-bound`;
  - mapping of area mapping zonder `upper-bound`, single: het grootste van de `mapped-value`'s en
    `default-value`, minstens 0;
  - mapping of area mapping zonder `upper-bound`, multiple/ordered: de som van de k grootste
    positieve `mapped-value`'s. Daarbij is k = `max-choices`/`max-associations` als die niet 0 is,
    anders alle entries. Elke entry telt één keer: `map_response` telt elke waarde één keer, en
    bij area mapping telt elk gebied één keer (ADR 0018). Een positieve `default-value` maakt
    het maximum onbegrensd.
- **Onbegrensd of niet te berekenen** (positieve `default-value` zonder `upper-bound`, of een
  sleutel uit template processing): de editor schrijft geen MAXSCORE en geen `normal-maximum`, en
  toont "maximum unknown".

### 4. Herkennen en bijwerken
- Bij openen herkent de editor de vorm als de response processing exact bestaat uit:
  - de nulzetting;
  - daarna alleen regels uit de tabel van §2, elk voor een andere, bestaande responsvariabele;
  - daarna alleen regels die de feedbackherkenning (stap 5) accepteert.

  Witruimte en commentaar tellen niet mee. De volgorde van de scoringsregels hoeft niet gelijk
  te zijn aan de documentvolgorde; bij herschrijven wordt het de documentvolgorde.
- **Herkend**: als er een vraag bijkomt of verdwijnt, of een sleutel verandert, herschrijft de
  editor het scoringsdeel en MAXSCORE/`normal-maximum`. Het feedbackdeel blijft staan. Wijkt
  MAXSCORE bij openen af van de berekende som, dan wordt hij bij opslaan bijgewerkt, met een
  melding.
- **Niet herkend** (vrije RP, of een template met een ander item): de editor raakt de response
  processing en MAXSCORE niet aan. Hij meldt "Scoring is custom; new questions are not added to
  the score", en bij een nieuwe interactie zonder regel komt een hint in de problemenlijst.
- **Terug naar één interactie**: is het resultaat exact gelijk aan een template (`RESPONSE`, geen
  feedback), dan schrijft de editor weer de template, met een melding. Anders blijft de
  standaardvorm.

### 5. Samenhang
- **AUTH-05** (SCORE zonder berekening): met deze vorm heeft SCORE altijd een berekening, zolang
  er minstens één sleutel is. Zonder sleutels schrijft de editor geen response processing; dan
  geven AUTH-01 en AUTH-05 hun hints.
- **Menselijk gescoorde interacties** (extended text, drawing, upload) krijgen geen regel. In een
  gemengd item is SCORE het automatische deel. Het menselijke deel is een eigen outcome met
  `external-scored="human"` en een eigen `normal-maximum` (AUTH-12 voor de beoordelaar).
  - Hoe die delen samen één itemscore worden, legt de spec niet vast: dat is outcome processing
    in de toets of het scoringssysteem.
  - MAXSCORE dekt hier alleen SCORE. Dat punt is open voor stap 4/8.
- **RPT-01/RPT-02**: er staat geen template plus losse regels door elkaar; de vorm is altijd
  volledig uitgeschreven.

## Voorbeeld
`docs/besluiten/voorbeelden/0029-standaard-rp-meerdere-interacties.xml`: choice (match), text
entry (mapping, 2 punten) en select point (area mapping), MAXSCORE 4.
- Geldig volgens libxml2 en Xerces (`spec/tools/validate.mjs`, `validate-xerces.mjs`).
- Geen meldingen van de regelcatalogus.
- RP-engine: alles goed 4, niets ingevuld 0, alleen de text entry goed 2.
