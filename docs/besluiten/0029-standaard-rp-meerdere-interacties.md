# 0029 — Standaard response processing voor items met meer dan één interactie

Datum: 2026-11-26 · Status: besloten (spec-analist, op vraag van de lead). Aangevuld 2026-11-27
volgens ADR 0032: regelvorm "bereik" (§2), adaptief-veilige variant (§2a), externe scoring (§5).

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
- **Adaptieve items** (`adaptive="true"`): de adaptief-veilige variant van §2a geldt alleen voor
  items waarvan het enige adaptieve gedrag hintknoppen zijn (ADR 0032 punt 3). Alle andere
  adaptieve logica blijft eigen werk (stap 5): stapsgewijze vragen, `numAttempts`, adaptieve
  templates zoals het officiële `Example05-feedbackBlock-adaptive`. Die RP wordt niet herkend en
  blijft onaangeroerd (§4).
- **Alleen menselijk gescoord** (geen enkele respons met een regel uit §2): geen response
  processing, zie §5.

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
   | **bereik** (slider; de auteur koos "A range", ADR 0032 punt 2) | if `and(gte(R, lo), lte(R, hi))`: SCORE := sum(SCORE, float 1) | — (eigen vorm) |
   | anders `qti-correct-response` | if `match(R, correct(R))`: SCORE := sum(SCORE, float 1) | `match_correct` |
   | geen van vier | geen regel (AUTH-01 meldt het) | — |

   **De regelvorm "bereik"**, exact:
   `qti-response-if` → `qti-and` met precies twee operanden, in deze volgorde:
   - `qti-gte` met `qti-variable R` en `qti-base-value` (lo);
   - `qti-lte` met `qti-variable R` en `qti-base-value` (hi).

   Daarna komt dezelfde `qti-set-outcome-value SCORE` als bij match.
   - Beide `base-type`'s zijn gelijk aan het base-type van R (`integer` of `float`), met lo ≤ hi.
     De grenzen tellen mee (≥ en ≤).
   - De declaratie heeft een `qti-correct-response` binnen [lo, hi]: de sleutel van de auteur, en
     anders het midden. Bij integer wordt het midden naar beneden afgerond. Die waarde dient
     alleen voor de getoonde oplossing en voor AUTH-01; de score komt uit de grenzen.
   - Een NULL-respons geeft in `qti-gte` NULL, en dus geen punt.
   - Het bereik zelf staat alleen in de regel. Het model van de editor bewaart lo en hi, en
     herkent ze bij openen uit de regel.

### 2a. Adaptief-veilige variant (hintknoppen, ADR 0032 punt 3)
Voor een item met `adaptive="true"` waarvan het enige adaptieve gedrag een of meer hintknoppen
zijn. Het is de standaardvorm van §2 met twee extra blokken achteraan. Omdat outcomes bij
adaptieve items niet per poging worden teruggezet (info §2.2.2.3), is de nulzetting hier
noodzakelijk; dankzij die nulzetting kunnen de optelregels niet over pogingen heen oplopen.

1. Nulzetting (§2.1) en de scoringsregels (§2.2), ongewijzigd.
2. **Per hintknop H** (een `qti-end-attempt-interaction` met `count-attempt="false"`, zodat een
   hint geen poging kost): if `qti-variable H`: FEEDBACK := `qti-multiple(qti-variable FEEDBACK,
   qti-base-value identifier HINT_<H>)`.
   - FEEDBACK is een outcome `multiple identifier` zonder default.
   - Bij de knop staat een `qti-feedback-block outcome-identifier="FEEDBACK" identifier="HINT_<H>"
     show-hide="show"`.
   - Een eenmaal gevraagde hint blijft zichtbaar, want FEEDBACK wordt niet teruggezet.
3. **Afronding**, als laatste regel: if `qti-or(qti-is-null(H₁), qti-not(H₁), …)` voor één knop.
   Bij meer knoppen geldt de voorwaarde "geen enkele knop ingedrukt": een `qti-and` van zulke
   `qti-or`'s, één per knop. Dan wordt `completionStatus` := `qti-base-value identifier
   completed`.
   - Een gewone inzending rondt het item af (info §2.5).
   - Een hintverzoek niet; de score van die poging telt dan nog niet als eindscore.
   - De `qti-is-null`-tak is er voor players die een niet-gebruikte knop als NULL doorgeven in
     plaats van `false`. Zonder die tak zou zo'n item nooit afronden.
   - `completionStatus` is ingebouwd en wordt niet gedeclareerd.

Haalt de auteur de laatste hintknop weg, dan biedt de editor aan om terug te gaan naar
`adaptive="false"` en de gewone standaardvorm (met melding; Ctrl+Z draait terug).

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
  - bereik: 1;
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
  - daarna alleen regels uit de tabel van §2, elk voor een andere, bestaande responsvariabele.
    Een bereikregel geldt alleen als herkend als zijn vorm exact is, de base-types kloppen en
    lo ≤ hi. Ligt de correct-response buiten [lo, hi], dan blijft de vorm herkend, maar de
    editor meldt het en zet de waarde bij bewerken binnen het bereik;
  - bij `adaptive="true"`: daarna alleen hintregels en precies één afrondingsregel volgens §2a,
    elk voor een bestaande end-attempt-respons;
  - daarna alleen regels die de feedbackherkenning (stap 5) accepteert.

  Outcomes met `external-scored` horen niet in de RP voor te komen; doen ze dat wel, dan is de
  vorm niet herkend (§5).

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
- **Externe scoring** (ADR 0032 punt 1). Menselijk of extern gescoorde interacties (extended
  text, drawing, upload, of elke vraag die de auteur op "scored by a person/system" zet) krijgen
  geen regel. Er zijn twee gevallen:
  - **Niets scoort automatisch** (geen enkele regel uit §2): SCORE zelf krijgt
    `external-scored="human"` (of `externalMachine`). `normal-maximum` is de som van de punten
    van die vragen, en er is geen `qti-default-value` en geen response processing. MAXSCORE is
    dezelfde som. Dit is het voorbeeld uit de Implementation Guide (External Scoring), en AUTH-05
    meldt niets.
  - **Gemengd**: SCORE is het automatische deel volgens §2. Elke extern gescoorde vraag krijgt
    een eigen outcome `SCORE_<rid>` (float, single, `external-scored`, `normal-maximum` = haar
    punten). MAXSCORE en SCORE/`normal-maximum` dekken alleen het automatische deel.
  - **Nooit `external-scored` op een outcome die de RP zet.**
  - Botst `SCORE_<rid>` met een bestaande identifier, dan komt er `_2`, `_3`, … achter.
  - Bij de overgang tussen de twee gevallen verhuist `external-scored` met een melding:
    - komt de eerste automatisch gescoorde vraag erbij, dan gaat het van SCORE naar
      `SCORE_<rid>`;
    - verdwijnt de laatste, dan gaan alle `SCORE_<rid>`'s op in SCORE `external-scored`, met de
      som als `normal-maximum`. De uitsplitsing per vraag vervalt; de melding zegt dat, en
      Ctrl+Z draait het terug. Zo telt geen punt dubbel.
  - Een rubric voor de beoordelaar volgt AUTH-12: `use="scoring" view="scorer"`.
  - Hoe het automatische en het menselijke deel samen één itemscore worden, legt de spec niet
    vast: dat is outcome processing in de toets of het scoringssysteem. Dat punt is open voor
    stap 4/8.
- **RPT-01/RPT-02**: er staat geen template plus losse regels door elkaar; de vorm is altijd
  volledig uitgeschreven.

## Voorbeeld
`docs/besluiten/voorbeelden/0029-standaard-rp-meerdere-interacties.xml`: choice (match), text
entry (mapping, 2 punten) en select point (area mapping), MAXSCORE 4.
- Geldig volgens libxml2 en Xerces (`spec/tools/validate.mjs`, `validate-xerces.mjs`).
- Geen meldingen van de regelcatalogus.
- RP-engine: alles goed 4, niets ingevuld 0, alleen de text entry goed 2.

`docs/besluiten/voorbeelden/0029-adaptief-bereik-extern.xml` (§2a, bereik, gemengd extern):
- adaptief, met een slider (bereik 80–90, integer, sleutel 85) en een choice (match);
- een lang antwoord met `SCORE_RESPONSE_3` (human, 3 punten) en een scorer-rubric;
- één hintknop met `count-attempt="false"`;
- MAXSCORE 2.

`docs/besluiten/voorbeelden/0029-alleen-extern.xml` (§5, niets automatisch): extended text en
upload, SCORE `external-scored="human"` met `normal-maximum` 8, en geen RP.

Alle drie zijn geldig volgens libxml2 en Xerces, en de regelcatalogus meldt niets.

RP-engine, per poging:

| Poging | Resultaat |
|---|---|
| hint gevraagd | SCORE 0, FEEDBACK = {HINT_HINT_1}, `completionStatus` niet gezet |
| gewone inzending, alles goed | SCORE 2, `completionStatus` completed |
| bereikgrens 80 + fout antwoord | SCORE 1 |
| 95 (buiten bereik) + goed antwoord, knop NULL | SCORE 1, completed (de NULL-tak werkt) |

De engine bewaart geen outcomes over pogingen heen. Dat FEEDBACK blijft staan en dat SCORE niet
oploopt, volgt uit de spec (info §2.2.2.3) en de nulzetting, maar is niet in één sessie
nagerekend.
