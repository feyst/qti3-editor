# Variant B (stap 5) — kaart: waar zit elk element en attribuut

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Bron en tests:
[bron/](bron/). Volledigheid volgt [spec-brief.md](../spec-brief.md).

## Leeswijzer

Feedback is een object op het vel, op de plek waar de leerling het ziet (vlak.md §5). Het tabje is
een knop met een **wanneer-zin**: "shown when **the answer to question 1 is wrong** ▾". Enter op die
knop opent de keuzes.

| Waar | Wat |
|---|---|
| Onder een vraag | *Add feedback ▾*: right / wrong (or empty) / every question right / score at least… / after the hint / own rule |
| In een antwoordrij | *Feedback for this answer*: inline feedback naast die keuze |
| Onderaan het vel | **After submitting**: de pop-up-feedback (modal), als eindnoten in Word, met *Add feedback after submitting* |
| Properties | *Where* · *When* · *Show or hide* · *Title* (modal) · de regel erachter · *Advanced: result and value* |
| Zijpaneel *All feedback (n)* | Alle feedback in het item, gegroepeerd per soort, met de wanneer-zin, de tekst en een eventueel probleem. Enter springt ernaartoe. |
| Statusbalk › *Rules* | Het Rules-blad van de scoring-werkmap (ADR 0034), met de groepen *Scoring*, *Feedback* en *Hints and finishing* |
| *Show as* (boven het vel) | Situaties en *Try it*, uitgerekend met de **echte item-sessie** van de app |

## De elementen

| Spec | Waar |
|---|---|
| `qti-modal-feedback` | *After submitting* onderaan het vel; *Where: After submitting (pop-up)* |
| ↳ `outcome-identifier`, `identifier` | Volgen uit *When* (zie de tabel hieronder); met de hand in *Advanced: result and value* |
| ↳ `show-hide` (verplicht, geen default) | *Show or hide: Show when this happens / Hide when this happens*. Wordt **altijd** geschreven; Properties zegt dat. |
| ↳ `title` | *Title* (optioneel), met de hulptekst "Players may ignore it" |
| ↳ `qti-content-body` (verplicht in 3.0.1) | De tekst van het object; altijd in een `qti-content-body` geschreven. 3.0.0-materiaal zonder content body wordt bij openen zichtbaar opgewaardeerd (ADR 0006); niet in het prototype. |
| ↳ `qti-stylesheet`, `qti-catalog-info`, `data-*` | Bewaard; catalog in stap 7, klassen en `data-*` via de gewone inhoudsvelden (stap 2) |
| `qti-feedback-block` | *Where: In the text, under the question*. Een blok na de vraag; de hint verschijnt ook zo, bij de knop. |
| ↳ `show-hide` (default show) | Zoals bij modal; geschreven als `show` of `hide` |
| ↳ in keuzes, gap-match- en hottext-inhoud | Volgens vlak.md (blok in een keuze kan niet, inline wel); het prototype plaatst blokken onder de vraag |
| `qti-feedback-inline` | *Feedback for this answer* in de antwoordrij; *Where: Next to an answer* (alleen in een keuze) |
| ↳ geen feedback-block erin | Kan niet ontstaan: inline is een kort tekstveld |
| `qti-feedback-block` in `qti-template-block` | Stap 6 (template-inhoud); bewaard |
| `qti-test-feedback` (`access` atEnd/during) | Stap 8: dezelfde wanneer-zin op toetsniveau, met *Show: during the test / at the end* |
| Feedback in een prompt | Kan niet: *Add feedback* staat onder de vraag, niet in de prompt |
| Interacties in feedback (SHOW-02) | Alleen in een adaptief item; het prototype biedt het niet aan (vervolgvraag = eigen regels) |

## *When* → outcome, regel en blok (de herkenbare vorm, ADR 0014)

Bij elke keuze schrijft de editor in één transactie de outcome-declaratie (als die er nog niet is),
de regel en het feedbackattribuut. Bij openen herkent hij de vorm terug.

| *When* | Outcome | `identifier` | Regel (groep *Feedback*, na scoring en lookups) |
|---|---|---|---|
| the answer to question n is right | `FEEDBACK` (identifier, multiple) | `Qn_RIGHT` | `IF` de scoringsvoorwaarde van die vraag (`MATCH(R, CORRECT(R))`, of de marge/het bereik) `SET FEEDBACK = MULTIPLE(FEEDBACK, "Qn_RIGHT")` |
| the answer to question n is wrong **or empty** | `FEEDBACK` | `Qn_WRONG` | `IF OR(IS_NULL(R), NOT(goed))`. Zonder de `IS_NULL` zou een leeg antwoord (NULL) géén feedback geven. |
| every question is right | `FEEDBACK` | `ALL_RIGHT` | `IF AND(goed₁, goed₂, …)` |
| the score is at least x | `FEEDBACK` | `SCORE_AT_LEAST_x` | `IF GTE(SCORE, x)`, na de scoring, dus op de eindscore (ADR 0029 §2.4) |
| the student picks this answer | `FB_<rid>` (identifier, zelfde cardinality als de vraag) | de identifier van de keuze | `SET FB_<rid> = <rid>`: één regel per vraag, ongeacht hoeveel antwoorden feedback hebben |
| the student asks for the hint “…” | `FEEDBACK` | `HINT_<H>` | Uit de hintknop (ADR 0029 §2a), niet uit de feedbackgroep |
| something else (own rule) | zelf gekozen (*Advanced*) | zelf getypt | Geen. De auteur zet de outcome in *Rules*. Zet geen regel hem, dan volgt FB-01. |

- Er staat één regel per verschillende *When*. Twee blokken met dezelfde *When* delen die regel.
- Bij *Delete* van het laatste blok verdwijnt de regel ook.
- **Adaptief met een hintknop.** De hele feedbackgroep staat in
  `IF OR(IS_NULL(H), NOT(H))`: alleen bij een echte inzending. Zonder die voorwaarde toont een
  hintpoging "wrong" bij de nog lege antwoorden (zie de rationale).
- **Volgorde** volgens ADR 0029 §4: scoring, lookups, feedback, hints, afronding.

## Properties van een feedbackobject

| Veld | Spec |
|---|---|
| *Where* | het element: `qti-modal-feedback` / `qti-feedback-block` / `qti-feedback-inline` |
| *When* | het knopmenu, zoals het tabje; schrijft outcome, `identifier` en regel |
| *Show or hide* | `show-hide` |
| *Title* (modal) | `title` |
| *The rule behind it* | De regel in woorden, plus *Show in Rules*. "No rule sets it" is een waarschuwing. |
| *Advanced: result and value* | `outcome-identifier` (alleen outcomes van base-type identifier, SHOW-01) en `identifier`. Wie hier iets wijzigt, maakt er "own rule" van. |
| Tab *Accessibility* | `role`, `aria-*`, `data-qti-suppress-tts`, `data-ssml` (stap 2/7; niet in dit prototype) |

## Samenhang met scoring (ADR 0029, ADR 0034)

| Situatie | Wat er gebeurt |
|---|---|
| Item met één vraag en een template | De eerste feedback zet de template om naar de standaardvorm, met een melding (ADR 0014; niet in het prototype: dat heeft twee vragen) |
| Standaardvorm | De groep *Feedback* hoort bij de herkende vorm en wordt bij elke wijziging van een feedbackobject opnieuw geschreven. Het scoringsdeel blijft staan. |
| *Use own rules for scoring…* (Rules) | Dialoog *What / After / Why*. De scoringsregels worden van de auteur, als exacte kopie (de XML is gelijk; getest). De **groep Feedback blijft beheerd** door de feedbackobjecten, zolang hij herkenbaar is. |
| Een feedbackregel met de hand gewijzigd | Wordt een eigen regel; het object krijgt de wanneer-zin "… (own rule)". De editor herschrijft hem nooit. Beschreven, niet gebouwd: het Rules-blad is hier alleen-lezen; bewerken gebeurt in de regel-editor van ADR 0034. |
| *Add a feedback rule…* in Rules | Dezelfde wanneer-keuzes. Een nieuwe pop-up-feedback komt onder *After submitting* te staan; de tekst typ je op het vel. |
| Adaptief zonder hintknop | Eigen regels (ADR 0029 §1); de feedbackgroep is daar niet beheerd |

## Voorbeeldweergave (*Show as*, *Try it*)

| Situatie | Bron |
|---|---|
| *Author (everything)* | alles, met tabjes en wanneer-zinnen |
| *Student · before answering* | geen RP |
| *Student · question 1 right / wrong*, *both right (score 2)*, *submitted without answers* | **`createItemSession`** van `packages/qti-model`, met één inzending |
| *Student · picks “…”* (per keuze, als er feedback per antwoord is) | idem |
| *Student · asked for the hint* / *… then answered both right* | idem, met een hintpoging en daarna een inzending |
| *Student · my own answers (Try it)* | Antwoorden kiezen, dan *Check* of *Show hint*, en *Start again*. Pogingen worden opgeteld; het logboek toont "Attempt 2: hint → check · finished". |

- Verborgen feedback wordt één regel "Not shown in this situation: … Show everything" (vlak.md §8).
- De banner toont de waarden die de engine gaf: "SCORE 0 · FEEDBACK {Q1_WRONG, Q2_WRONG} ·
  FB_RESPONSE_1 B · completionStatus completed".
- De wissel wordt gemeld met de getoonde feedback: "Page now shows: Student · picks “Oxygen”.
  Feedback shown: “…”, “…”".

## Validatieregels

| Regel | Hoe |
|---|---|
| SHOW-01 (outcome identifier, single/multiple) | Voorkomen: *Advanced* biedt alleen zulke outcomes; de editor maakt ze zelf goed aan |
| SHOW-02 (interacties in feedback alleen adaptief) | Voorkomen: niet aangeboden |
| FB-01 (feedback nooit/altijd zichtbaar) | Getoond. Een eigen waarde die geen regel zet geeft "Never shown" (of "Always shown" bij hide) als vlag op het object, in *All feedback* en in Problems. |
| ADAPT-01 (`completionStatus`) | Uit de hintvorm (ADR 0029 §2a); andere adaptieve items gaan naar eigen regels |
| RP-02 | De regels zetten FEEDBACK met `MULTIPLE(FEEDBACK, "…")` (identifier) en FB_<rid> met de respons zelf, dus met het juiste type |
| DECL-01 | Vaste namen (`FEEDBACK`, `FB_<rid>`); botsen kan niet, want een eigen outcome-naam wordt bij aanmaken gecontroleerd (stap 4) |
| AUTH-08 (lege feedback) | Vlag "Empty" en een warning, tot er tekst staat |
