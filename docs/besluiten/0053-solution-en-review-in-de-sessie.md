# 0053 — Wanneer solution en review in een itemsessie bereikbaar zijn

Datum: 2026-12-11 · Status: besloten (spec-analist, interpretatievraag van model-dev via de lead)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Vraag
`src/rp/item-view.ts` (ADR 0052, plak 3 en 4) heeft een lezing van de spec nodig. Er zijn drie
punten:
1. Vanaf wanneer mag de kandidaat met `show-solution="true"` de solution state in?
2. Wat verbergt `allow-review="false"`, en vanaf wanneer?
3. Hangt het ene van het andere af?

## Wat de spec zegt
- `show-solution` (info§7.19.4, impl§4.4.2.3): "controls whether or not the system may provide the
  candidate with a way of entering the solution state". Default `false`. Over het moment zegt de
  tekst niets.
- Figuur 2.1 in info§2.2.1 toont de levenscyclus van de itemsessie. De solution state is alleen
  bereikbaar vanuit **closed**, met "begin solution", en gaat met "end solution" terug naar
  closed. Vanuit interacting, suspended of modal feedback loopt geen pijl naar solution.
  - Closed wordt bereikt na de laatste poging.
  - Closed wordt ook bereikt met "end itemSession" vanuit initial, interacting, suspended en modal
    feedback. Dat kan dus ook zonder poging, bijvoorbeeld als de toets eindigt.
- De lopende tekst van info§2.2.1 volgt dezelfde volgorde: "When no more attempts are allowed the
  item session passes into the closed state … Finally, for systems that support the display of
  solutions, the item session may pass into the solution state. In this state, the candidate's
  responses are temporarily replaced by the correct values".
- info§2.2.1 laat ruimte: "systems may support only a limited number of the indicated state
  transitions and/or support other state transitions not shown here". Een andere overgang is dus
  niet verboden, maar het is dan een eigen keuze en geen lezing van de spec.
- `allow-review` (info§7.19.3): "applies only after the end of the last attempt". Bij `false`:
  "the candidate can not review the qti-item-body or their responses once they have submitted
  their last attempt". Default `true`.
- In figuur 2.1 zijn review en solution twee aparte toestanden naast closed. Geen van beide
  kenmerken verwijst naar het andere.

## Besluit
1. **Solution alleen vanuit closed.** Met `show-solution="true"` biedt de sessie de solution aan
   zodra het item closed is: na de laatste poging, of bij adaptieve items met `completionStatus`
   `completed`. Tussen pogingen biedt de sessie de solution niet aan, en ook niet ervoor.
   - Dat volgt figuur 2.1.
   - Een solution tussen pogingen zou de kandidaat de correcte waarden laten zien en daarna nog een
     poging geven. Dat is een overgang die de figuur niet toont, en het ondermijnt de score.
2. **Closed zonder poging telt mee.** Wordt de sessie beëindigd zonder poging ("end itemSession"
   vanuit initial), dan is het item ook closed, en gelden solution en review op dezelfde manier.
   In de itempreview gebeurt dat alleen als die het beëindigen van een sessie aanbiedt. Anders is
   "closed" daar gelijk aan "na de laatste poging".
3. **`allow-review="false"`** verbergt body en antwoorden pas zodra het item closed is. Vóór de
   laatste poging heeft het geen effect. Dit is de lezing van model-dev en die klopt.
4. **Onafhankelijk.** `show-solution` en `allow-review` hangen niet van elkaar af: solution mag
   ook bij `allow-review="false"`. Ook dit is de lezing van model-dev en die klopt. De spec zegt
   niet uitdrukkelijk dat het mag, maar figuur 2.1 en de beide tabellen koppelen de twee nergens.
5. **Losstaand: de auteursweergave.** Wat de editor de auteur buiten de kandidaatsessie laat zien,
   zoals het correct response in Properties of in de scoringweergave, is geen solution state. Dit
   besluit beperkt dat niet.

## Gevolg
- In `itemViews` wordt `solution.available` gelijk aan `closed && showSolution`. `reason` wordt
  `'not-closed'` in plaats van `'not-started'`.
- De kop van item-view.ts verwijst naar dit besluit en naar figuur 2.1 in plaats van naar de
  eigen lezing.
- Spec-tests: info§2.2.1 (figuur 2.1) en info§7.19.4 voor solution, info§7.19.3 voor review.
