# Spec-brief ontwerpstap 5 — feedback

Spec-kant van de brief, door de `qti-spec-analist` (2026-11-26). Bron: ASI 3.0.1-XSD en
Information Model (`info`). Volledige lijst: `spec/coverage/feedback.json`. Regel-id's verwijzen
naar [validatieregels.md](../../validatieregels.md).

Afbakening: de plaatsing van feedback in de tekst staat in de brief van stap 2 (groep H); het
zetten van de outcome die feedback aanstuurt gebeurt in de response processing (stap 4). Deze stap
gaat over de koppeling daartussen en over adaptieve items. Test-feedback (toetsniveau) hoort bij
stap 8 maar werkt hetzelfde en staat hier ter volledigheid.

## Het mechanisme

Feedback is inhoud die zichtbaar wordt afhankelijk van de waarde van een **outcomevariabele**
(`info§2.3.4#Variable`, `info§2.6#Main2p6`):

- `outcome-identifier` wijst naar een outcome met **base-type identifier** en cardinality
  **single of multiple** (SHOW-01).
- `identifier` is de waarde waarop getest wordt.
- `show-hide`: `show` = verborgen, tenzij de outcome gelijk is aan of bevat `identifier`;
  `hide` = zichtbaar, tenzij.
- De response processing zet die outcome (stap 4). Gebruikelijk is één outcome (vaak `FEEDBACK`,
  multiple) waarin per situatie een identifier wordt toegevoegd. Dat is een conventie, geen eis.

Een feedbackelement waarvan de outcome nooit een passende waarde krijgt, is nooit (show) of altijd
(hide) zichtbaar; de editor moet dat signaleren (FB-01).

## De elementen

| Element | Waar | Attributen | Inhoud | specRef |
|---|---|---|---|---|
| `qti-modal-feedback` | direct in het item, na de response processing; meerdere toegestaan | `outcome-identifier`!, `identifier`!, **`show-hide`! (geen default)**, `title` | `qti-stylesheet*`, **`qti-content-body`** (verplicht in 3.0.1), `qti-catalog-info?` | `info§5.93#Data_ModalFeedback` |
| `qti-feedback-block` | blok in de tekst, ook in keuzes en in gap-match/hottext-inhoud | `outcome-identifier`!, `identifier`!, `show-hide` (show) | `qti-stylesheet*`, `qti-content-body?`, `qti-catalog-info?` | `info§5.49#Data_FeedbackBlock` |
| `qti-feedback-inline` | inline in de tekst en in keuzes | idem | inline-inhoud direct | `info§5.52#Data_FeedbackInline` |
| `qti-feedback-block` in een `qti-template-block` | als boven | idem | `qti-content-body` (andere inhoudsset) | `info§5.148#Data_TemplateBlockFeedbackBlock` |
| `qti-test-feedback` (stap 8) | in de toets en test parts | `access`! (atEnd/during), `outcome-identifier`!, `identifier`!, `show-hide`! , `title` | als modal | `info§5.157#Data_TestFeedback` |

Plus de gemeenschappelijke inhoudsattributen (stap 2, groep J) op block en inline, en
`data-*` op modal.

Inhoud van modal feedback (`qti-content-body`, content set `set-05`): HTML-blokken, MathML,
printed variables, template-content en SSML, maar **geen interacties en geen andere feedback**.

## Feedback per keuze
`qti-simple-choice` en `qti-simple-associable-choice` mogen `qti-feedback-inline` en
`qti-feedback-block` bevatten. Daarmee kan feedback bij een gekozen optie staan ("dit is fout
omdat …"). De koppeling blijft via een outcome: de response processing moet de identifier van de
gekozen keuze in een feedback-outcome zetten. Er is **geen** directe koppeling tussen keuze en
feedback in QTI; die moet de editor zelf leggen en vertalen naar regels.

## Adaptieve items
Een item met `adaptive="true"` (`info§4.1.7#RootCharacteristic_AssessmentItem.Attr_adaptive`)
gedraagt zich anders (`info§2.2.1#Lifecycle`):

- Outcomes worden tussen pogingen **niet** teruggezet; bij niet-adaptieve items wel, vóór elke
  response processing (naar de default, of 0 voor numerieke outcomes zonder default).
- De kandidaat mag antwoorden herzien en opnieuw indienen; alleen de laatste set outcomes telt.
- Het item hoort zelf aan te geven dat het klaar is door de ingebouwde outcome `completionStatus`
  op `completed` te zetten (ADAPT-01). `max-attempts` uit de item-session-control wordt dan
  genegeerd.
- Alleen in adaptieve items mag feedback **interacties bevatten** (SHOW-02): bijvoorbeeld een
  vervolgvraag die verschijnt na een fout antwoord.
- `qti-end-attempt-interaction` (stap 3) is het gebruikelijke middel om een hint op te vragen
  zonder af te ronden.
- Adaptieve items passen niet bij een toets in submission-mode *simultaneous* (stap 8).

## Valkuilen
1. `show-hide` heeft op modal feedback (en test feedback) **geen default** en is verplicht; op
   block en inline is de default `show`. De editor moet het op modal altijd schrijven.
2. Het Information Model noemt `qti-content-body` van modal feedback optioneel, de 3.0.1-XSD
   verplicht; bij 3.0.0-materiaal zonder content body upgradet de editor zichtbaar (ADR 0006).
3. `qti-feedback-inline` mag geen feedback-block bevatten; feedback in elkaar nesten mag verder
   wel (`info§5.49`).
4. In een `qti-prompt` mag geen feedback staan.
5. Of feedback getoond wordt, hangt ook af van de toets (item-session-control `show-feedback`, stap
   8) en van de player. In een los item kan de editor alleen de QTI-kant borgen.
6. `title` van modal feedback mag door de player genegeerd worden (`info§5.93.4`).
7. Bij niet-adaptieve items betekent het terugzetten van outcomes dat feedback na een tweede
   poging opnieuw berekend wordt; logica die op "vorige poging" leunt werkt alleen adaptief.

## Validatieregels die deze stap raakt
SHOW-01, SHOW-02, FB-01, ADAPT-01, RP-02 (de regels die de feedback-outcome zetten), DECL-01.

## Open punten
Alle open punten hieronder zijn besloten volgens het advies in [ADR 0014](../../besluiten/0014-spec-onduidelijkheden-ronde-2.md).
1. **Hoe de editor de koppeling keuze ↔ feedback vastlegt.** QTI kent die niet direct. Advies:
   de editor genereert een vaste, herkenbare regelvorm in de response processing (bijv. "voeg de
   identifier van elke gekozen keuze toe aan FEEDBACK") en herkent die vorm bij het lezen, zodat
   de auteur een eenvoudige weergave krijgt. Afwijkende regels toont hij als vrije response
   processing. Dit is een ontwerp- en modelkeuze (architect + ontwerper), geen spec-eis.
2. **Feedback met standaardtemplates.** De templates zetten alleen SCORE. Wie feedback wil, heeft
   eigen regels nodig (of een template plus extra regels, wat volgens RPT-02 de template
   uitschakelt). Advies: zodra feedback wordt toegevoegd zet de editor de template om naar
   gelijkwaardige eigen regels en meldt dat.
