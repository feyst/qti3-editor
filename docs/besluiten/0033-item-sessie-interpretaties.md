# 0033 — Interpretaties in de item-sessie (pogingen, responsen, completionStatus)

Datum: 2026-11-27 · Status: besloten (spec-analist, op vraag van model-dev)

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
