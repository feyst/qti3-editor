# 0033 — Interpretaties in de item-sessie (pogingen, responsen, completionStatus)

Datum: 2026-11-27 · Status: besloten (spec-analist, op vraag van model-dev)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

Bron: kopcommentaar van `packages/qti-model/src/rp/item-session.ts`.

| # | Vraag | Spec | Besluit |
|---|---|---|---|
| 1 | Telt een poging die eindigt met een end-attempt-knop met `count-attempt="false"`? | info §5.45.3 zegt alleen "the number of attempts that a user can make using the endAttemptInteraction mechanism (this can be used to limit the number of hints)". Het attribuut is een boolean zonder default. info §2.2.2.2 zegt dat `numAttempts` "increases by '1' at the start of each attempt", zonder uitzondering. **De spec laat open** of `false` betekent dat de poging niet telt. | Wel zo lezen, conform ADR 0011 ("Counts as an attempt"): een poging die eindigt via een knop met `count-attempt="false"` telt niet. Uitwerking hieronder. |
| 2 | Blijven responsen staan tussen pogingen? | info §2.5: "allow the candidate to revise and submit their responses". info §2.2.2.2: responsen beginnen als NULL, en de default wordt alleen "at the start of the first attempt" gezet. Nergens worden responsen teruggezet. | Ja, responsen blijven staan. **Behalve end-attempt**: zie hieronder. |
| 3 | Non-adaptief: terugzetten en rapporteren | info §2.2.2.3 en §2.5: outcomes gaan "reset to their default values prior to each invocation"; de engine "must only report the first set of outcomes produced or limit the number of attempts to some predefined limit". `completionStatus` "remains with this value … unless set … in responseProcessing". | Terugzetten naar de default, ook zonder default bij numeriek (§2.2.2.3); `completionStatus` niet terugzetten. Rapporteren: zie hieronder. |
| 4 | Wanneer sluit de sessie? | info §2.2.2.3: "If an Adaptive Item sets completionStatus to completed then the session must be placed into the closed state". info §7.19.1: voor non-adaptieve items bepaalt `max-attempts` het aantal pogingen; "If it is unspecified it is treated as 1"; 0 = geen limiet; bij adaptieve items wordt het genegeerd. | Klopt: `completed` sluit alleen bij `adaptive="true"`, en non-adaptief sluit via `max-attempts`. Kandidaat, tijd of uitzondering kunnen altijd sluiten (§2.2.2.3). Default: zie hieronder. |

## Uitwerking

### Punt 1: niet-tellende pogingen
- **Telmoment.** `numAttempts` gaat omhoog aan het begin van een poging, dus tijdens de RP van
  de hintpoging telt die poging zelf mee. "Niet tellen" betekent: de volgende poging verhoogt
  `numAttempts` niet, zodat de hintpoging achteraf geen poging heeft gekost.
- **Grens.** Ook de grens van `max-attempts` telt alleen tellende pogingen.
- **Eén knop per poging.** Per poging eindigt hoogstens één knop de poging (info §5.45). De
  situatie "meerdere knoppen ingedrukt" bestaat dus niet.
- **Andere knoppen.** Een knop zonder `count-attempt`, of met `true`, telt gewoon.
- Op de 1EdTech-lijst.

### Punt 2: de respons van een end-attempt-knop
Wijkt af van de huidige code. info §5.45 zegt: "If the candidate invokes response processing
using an endAttemptInteraction then the associated response variable is set to 'true'. If
response processing is invoked in any other way … then the associated response variable is set
to 'false'. The default value … is always ignored."
- Tijdens elke RP is precies de gebruikte knop `true` en is elke andere end-attempt-respons
  `false`, **niet NULL**. Dat geldt ook bij een gewone inzending.
- Vóór de eerste poging is de respons NULL, zoals elke respons. Daar kijkt geen RP naar.
- De NULL-tak in de afrondingsregel van ADR 0029 §2a blijft staan, als bescherming tegen
  players die het anders doen.

### Punt 3: rapporteren bij non-adaptief
- Zonder limiet rapporteert de engine de eerste set.
- Met `max-attempts` > 1 rapporteert hij de laatste set. De spec noemt de limiet een alternatief
  voor "first set" en zegt niet welke set dan telt; dit is onze lezing.

### Punt 4: default voor `max-attempts`
- Bij non-adaptief is de default **1** als het item of de toets niets zegt (info §7.19.1). De
  huidige optie `maxAttempts` (default onbeperkt) moet dat volgen.
- De preview van stap 11 mag een ander scenario kiezen (ADR 0015), maar dan expliciet.
- Op de 1EdTech-lijst: het verschil tussen "reset to default (or NULL if no default)" (§2.5) en
  "initialized to 0 for numeric" (§2.2.2.3) bij numerieke outcomes zonder default.

## Gevolgen
model-dev past `submit()` in `item-session.ts` aan:
- de end-attempt-respons is `false` in plaats van NULL (punt 2);
- de default van `maxAttempts` is 1 bij non-adaptief, plus de rapportage bij een limiet
  (punt 3/4);
- het kopcommentaar verwijst naar dit ADR.

## Aanvulling 2026-12-04: wat `show-feedback="false"` verbergt

Vraag van ontwerper-c (stap 11, variant C, bevinding 11). Het prototype verbergt alle feedback
zodra de sessie gesloten is en toont hem tijdens de pogingen daarvoor.

**Wat de spec zegt.**
- `show-feedback` "affects the visibility of feedback **after the end of the last attempt**. If
  it is 'false' then feedback is not shown. This includes both Modal Feedback and Integrated
  Feedback even if the candidate has access to the review state" (`info§7.19.2`). De default is
  `false`.
- Over de pogingen ervoor: "A value of max-attempts greater than 1, by definition, indicates that
  any applicable feedback must be shown. […] However, once the maximum number of allowed attempts
  have been used (or for adaptive items, completion-status has been set to completed) whether or
  not feedback is shown is controlled by the show-feedback constraint" (`info§7.19.1`).
- Wat "geen feedback" betekent in review: "for non-adaptive items the absence of feedback is
  defined to be the version of the qti-item-body displayed to the candidate at the start of each
  attempt", dus de zichtbaarheid van geïntegreerde feedback volgens de **default**-waarden van
  de outcomes. "The setting of show-feedback should be ignored for adaptive items when allow-review
  is 'true'"; in review bepalen dan de eindwaarden de zichtbaarheid (`info§7.19.3`).

**Besluit** (preview en Try it; de engine levert de outcomes, de weergave past dit toe):
1. **Tijdens de pogingen vóór de laatste** (niet-adaptief, `max-attempts` > 1) en **tijdens de
   adaptieve cyclus** (tot `completionStatus` = `completed`): feedback volgt de outcomes, ook als
   `show-feedback="false"`. `show-feedback` zegt over die momenten niets.
2. **Na de laatste poging** met `show-feedback="false"`:
   - geen modal feedback van die poging;
   - geïntegreerde feedback (`qti-feedback-block`/`-inline`) zoals bij het **begin** van een
     poging: de zichtbaarheid volgt de default-waarden van de outcomes. Dat is niet hetzelfde als
     "alles verbergen". Een element met `show-hide="hide"` dat bij de defaults zichtbaar is,
     blijft zichtbaar. Een `show`-element dat bij de defaults al zichtbaar is, ook.
3. **`max-attempts="1"`** (ook de default voor niet-adaptief): de enige poging is de laatste. Met
   `show-feedback="false"` ziet de kandidaat dus nooit feedback van een poging. De preview zegt dat
   bij het instellen ("No feedback: there is only one attempt and feedback after it is off").
4. **Adaptief met `allow-review="true"`**: `show-feedback` wordt genegeerd. In review volgt de
   feedback de eindwaarden van de outcomes.
5. **`max-attempts="0"`** (geen limiet): de laatste poging is die waarna de kandidaat de sessie
   beëindigt. Of feedback tussendoor moet worden getoond, **zegt de spec niet**: §7.19.1 noemt
   alleen "greater than 1". Wij behandelen 0 als "meer dan 1" (punt 1), omdat onbeperkt opnieuw
   proberen zonder feedback weinig zin heeft. Op de 1EdTech-lijst.
6. **Testfeedback** (`qti-test-feedback`) valt hier niet onder. Die volgt `access` (`info§5.157`).
7. ADR 0015 (punt 11) blijft gelden: de preview start met `show-feedback` aan, zichtbaar en om te
   zetten.

## Aanvulling 2026-12-04: `completionStatus` na een poging

**Vraag** (ontwerper, stap 11): na een niet-adaptieve poging zegt `qti-components` "incomplete"
en onze engine "unknown". Wat hoort het te zijn?

**Wat de spec zegt** (`info§2.2.2.3#IV_Outcome`):
- "Delivery Engines must maintain the value of the built-in outcome variable completionStatus. …
  It starts with the reserved value 'not_attempted'. At the start of the first attempt it changes to
  the reserved value 'unknown'. It remains with this value for the duration of the item session
  unless set to a different value by a setOutcomeValue rule in responseProcessing."
- "Non-adaptive Items are not required to set a value for completionStatus, but they may do so."

**Besluit.**
1. **"unknown" is juist.** Dat geldt voor een poging waarin de response processing
   `completionStatus` niet zet. Onze engine volgt de spec.
2. **"incomplete" van `qti-components` is een afwijking van de spec**, geen toegestaan verschil
   tussen players. Alleen de response processing van het item mag de waarde veranderen (MUST
   "remains"). Dat geldt ook bij een ongeldig antwoord, waar de spike het zag.
3. **De preview** toont de waarde van onze engine en geeft voor dit verschil geen *Players can
   differ*. Het verschil komt in de log voor de conformance-tester. Het is een kandidaat voor de
   Citolab-issues (`docs/ontwerpen/11-preview-validatie/citolab-issues.md`), na een minimaal item.
4. **Adaptieve items:** daar sluit "completed" de sessie (`info§2.2.2.3`). Daar telt een verschil
   wél voor wat de kandidaat ziet. Dan geldt ADR 0015, punt 11.
