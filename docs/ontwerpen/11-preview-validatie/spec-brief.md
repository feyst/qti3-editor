# Spec-brief ontwerpstap 11 — preview en validatie

Spec-kant van de brief, door de `qti-spec-analist` (2026-11-26). Bron: Information Model (`info`
§2.2, §2.5, §2.8–2.9, klassebeschrijvingen), Implementation Guide (`impl` §4–5) en de regelcatalogus
(`spec/rules/catalog.json`, [validatieregels.md](../../validatieregels.md)). Uitgangspunten:
preview-renderer is Citolab `qti-components` (ADR 0001), de preview gebruikt dezelfde
response-processing-engine als de tests (`docs/specs/06-teststrategie.md`, laag 4), en ADR 0014
legt vast: "Draw again"/"Lock values", "Simulate PNP", stoppen na 100 constraint-pogingen.

Afbakening: QTI beschrijft wat een **delivery engine** moet doen, niet hoe een authoring-preview
werkt. Deze brief zegt welke spec-toestanden en -instellingen de preview moet kunnen tonen of
simuleren om een auteur te laten zien wat een kandidaat krijgt. Het ontwerp kiest wat in het
gewone pad komt.

## 1. De itemsessie (wat de preview moet kunnen doorlopen)

Toestanden (`info§2.2.1#Lifecycle`): **initial** → **interacting** (een poging loopt) →
(**suspended**) → einde poging: response processing → nieuwe poging of **closed** → eventueel
**review** en **solution**.

| Wat | Gedrag volgens de spec | Wat de preview moet tonen/doen |
|---|---|---|
| Begin | template processing (stap 6), dan responsevariabelen op NULL; bij de eerste poging krijgen ze hun default | templatewaarden tonen; vooringevulde defaults tonen als zodanig |
| Poging | `numAttempts` +1 bij elke poging; `duration` loopt (alleen bruikbaar als `time-dependent`, TIME-01) | teller en (bij time-dependent) tijd tonen |
| Einde poging | response processing; niet-adaptief: outcomes eerst terug naar default (numeriek zonder default: 0); adaptief: niet | alle outcomes na RP tonen, inclusief welke regels zijn uitgevoerd |
| Feedback | modal, block en inline volgens `show-hide` en de outcome (stap 5) | getoonde en verborgen feedback onderscheiden |
| Adaptief | herhalen tot `completionStatus` = `completed` | cyclus kunnen doorlopen; `completionStatus` tonen |
| End attempt | response van die knop wordt `true`, de rest `false`; RP start | knop werkt in de preview |
| Closed | antwoorden staan vast | |
| Review | item met eigen antwoorden, niet meer wijzigbaar | aparte weergave |
| Solution | antwoorden tijdelijk vervangen door de correct responses (of NULL als er geen is) | aparte weergave; laten zien welke interacties geen correct response hebben |
| `completionStatus` | begint als `not_attempted`, wordt `unknown` bij de eerste poging; waarden completed/incomplete/not_attempted/unknown | tonen |

## 2. Instellingen die de preview moet kunnen simuleren

**Item session control** (stap 8; `info§7.19#Derived_ItemSessionControl`): `max-attempts` (afwezig =
1, 0 = onbeperkt, genegeerd bij adaptief), `show-feedback` (na de laatste poging), `allow-review`,
`show-solution`, `allow-skipping` en `validate-responses` (alleen bij individual). Een los item
heeft geen item-session-control; de preview moet die dus als **instelbaar scenario** aanbieden,
met de spec-defaults als uitgangspunt.

**Geldig antwoord** (`validate-responses`, `info§7.19.7`): een antwoord is ongeldig als het de
eisen van de interactie schendt: `min-choices`/`min-associations`/`min-strings`, `required` op gaps
en inline choice, `pattern-mask`, `match-min`, `min-plays`. De preview moet kunnen laten zien of
een antwoord geldig is en welke `data-*-selections-message`/`data-patternmask-message` de kandidaat
dan krijgt.

**Overige variatie**:
- `shuffle` (met `fixed`) per interactie: meerdere keren schudden kunnen laten zien.
- Templatewaarden: opnieuw trekken en vastzetten (ADR 0014); melden als de constraint na 100
  pogingen niet waar werd.
- `QTI_CONTEXT` en eigen contextvariabelen: waarden kunnen invullen.
- PNP-supports: catalog-inhoud zichtbaar maken per support (ADR 0014), `qti-keyword-emphasis`,
  `data-qti-suppress-tts` (aangeven wat niet wordt voorgelezen).
- `view` van rubric blocks en outcomes: wisselen tussen candidate, scorer, author, …
- Taal (`xml:lang`) bij card-entries met meerdere talen.

## 3. Toetsniveau (later, met stap 8)
Een toetspreview moet volgens de spec ook kunnen: navigation- en submission-mode afdwingen,
selectie en ordening per sessie (inclusief `with-replacement`), pre-conditions en branch rules
(alleen linear), tijdslimieten (incl. `allow-late-submission`), outcome processing na elke
indiening met toets-outcomes die telkens worden teruggezet, test feedback `during`/`atEnd`,
gewichten en variable mappings. Adaptive selection (CAT) kan de preview niet simuleren zonder
externe engine. Advies: toetspreview als aparte, latere uitbreiding (open punt 2).

## 4. Interoperabiliteit: wat de preview níet bewijst
- `qti-components` is één player. Wat daar werkt, werkt niet per se elders; de spec laat veel
  presentatie vrij (stimulus-plaatsing, oriëntatie, shared-vocabulary-klassen, `title` van modal
  feedback, labels van slider-stappen). De preview moet duidelijk zijn dat het één weergave is.
- Waar `qti-components` en onze eigen engine verschillen (scoring, NULL-gedrag), is dat een
  bevinding voor de conformance-tester, geen keuze van de auteur.
- Delen die geen player kan uitvoeren zonder externe component: `qti-custom-operator`,
  `qti-custom-interaction`, PCI's zonder beschikbare module, CAT. De preview moet die als "niet
  voorvertoonbaar" markeren.

## 5. Validatie en de rol van de regelcatalogus

Drie lagen, alle drie met spec-verwijzing in de melding:

| Laag | Wat | Bron | Waar zichtbaar |
|---|---|---|---|
| 1. XSD | structuur, datatypen, verplichte attributen | ASI 3.0.1 / CP 3.0.1 (ADR 0006); libxml2 in de app, Xerces als tweede controle in CI | problemenlijst; output nooit ongeldig opslaan zonder melding |
| 2. Regelcatalogus | 93 regels (stand 2026-12-04; het actuele aantal staat in `validatieregels.md`) met id (bijv. NEST-01, BIND-02, TEST-03), ernst error/warning/note, correctievermelding; plus de preview-signalen PREV-01..03 (laag 3) | `spec/rules/catalog.json` (ADR 0007) | problemenlijst met regel-id en `specRef`; klik → het element |
| 3. Preview-signalen | wat alleen bij uitvoeren blijkt: feedback die nooit verschijnt (FB-01), constraint die niet haalbaar is, NULL-scores, expressies buiten hun domein | RP-engine | in de preview en als waarschuwing |

Uit de catalogus volgt voor het ontwerp:
- **Elke melding draagt een regel-id en een `specRef`**; de UI kan "waarom" tonen met een link naar
  de spec-paragraaf.
- **Ernst**: `error` = de editor slaat niet stil ongeldig op; `warning` = toegestaan maar
  waarschijnlijk niet bedoeld. Drie gevallen keuren wij goed terwijl een letterlijke
  Schematron-validator ze afkeurt (PCI-02, MINMAX-04, BIND-02 bij record); die krijgen een
  waarschuwing met die uitleg (ADR 0007).
- **Upgrades** van 3.0.0-materiaal verschijnen als aparte soort melding (ADR 0006).
- **Voorkomen gaat voor melden**: een groot deel van de regels (BIND-02/03, MINMAX-*, NEST-01,
  SCOPE-01, ORDER-01) is in de editors van stap 2–4 te voorkomen. De problemenlijst is voor wat
  overblijft en voor geïmporteerd materiaal.
- **Niet alles is statisch te controleren**: EXPR-01 (typen) wel, FB-01 en ADAPT-01 alleen
  benaderend; die zijn daarom `warning`.

## Validatieregels die deze stap raakt
Alle; in het bijzonder FB-01, ADAPT-01, TIME-01, EXPR-01, BIND-02, en de regels met een correctie
(EXT-01, NEST-01, MINMAX-04, BIND-02, PCI-02, OUTCOME-01, ARIA-02, COORDS-01, IDREF-01, PKG-02).

## Open punten
Alle open punten hieronder zijn besloten volgens het advies in [ADR 0015](../../besluiten/0015-spec-onduidelijkheden-ronde-3.md).
1. **Standaardscenario voor een los item.** Zonder toets is er geen item-session-control. Advies:
   de preview start met de spec-defaults (max-attempts 1, show-feedback **aan** in de preview
   ondanks default false, zodat de auteur feedback ziet, allow-review aan, show-solution aan) en
   zegt dat duidelijk; de auteur kan elk ervan omzetten.
2. **Toetspreview.** Advies: niet in deze stap; eerst itempreview volledig, toetspreview bij stap 8
   als vervolg, zonder CAT.
3. **Verschillen tussen `qti-components` en onze engine.** Advies: de preview toont bij elk antwoord
   de score van onze engine; als de player een andere score rapporteert, verschijnt een melding
   "players kunnen verschillen" en wordt het verschil gelogd voor de conformance-tester.
4. **Validatie tijdens typen of bij opslaan.** De spec zegt niets. Advies: XSD en regels
   doorlopend op de achtergrond (zoals spellingcontrole, F8 uit ADR 0005), met een volledige run
   bij opslaan en export.

## 6. Spec-toets voor de bouw van ADR 0052 (2026-12-05)
§4 was al bezet, daarom staat de spec-toets hier. Per onderdeel: wat de spec eist, wat er op main
staat en wat ontbreekt.

Op main:
- het model: `rp.createItemSession`, `rp.itemFeedbackVisibility`/`feedbackVisibility`,
  `rp.checkResponses`, `rp.createTestSession` met `now` en `timeFactor` (later vervangen door
  `extraTime`, zie 6.5), `createManualClock` en
  `createScaledClock`;
- *Try it*: `apps/web/src/shell/preview/sitting.ts`, `SittingProperties.tsx`, `WhatHappened.tsx` en
  `CitolabPreview.tsx`;
- een UI voor *Try the test* is er nog niet. Voor de toets toets ik dus alleen het model.

### 6.1 Instellingen van de sitting (`info§7.19#Derived_ItemSessionControl`)
| Instelling | Spec | Main | Oordeel |
|---|---|---|---|
| `max-attempts` | Niet-adaptief: afwezig = 1, 0 = onbeperkt. Adaptief: genegeerd (§7.19.1). | `createItemSession` (default 1, telt alleen tellende pogingen, ADR 0033 punt 1). `defaultScenario` zet 1. | ✓, met één fout: `attemptsLeft` in `sitting.ts` rekent met `numAttempts`. Na een hintpoging met `count-attempt="false"` toont het daardoor één poging te weinig. Moet de getelde pogingen gebruiken. |
| `show-feedback` | Alleen na de laatste poging; default false (§7.19.2). | `feedbackVisibility` volgt ADR 0033 §1–5. De preview start met aan (ADR 0015). | Model ✓. **UI fout**, zie §6.2. |
| `allow-review` | Alleen na de laatste poging; default true. Bij false mag de kandidaat body en antwoorden niet meer zien (§7.19.3). | Alleen gebruikt in `feedbackVisibility`. Na sluiten wordt de player `inert`. Dat is feitelijk review, ook als allow-review uit staat. | **Ontbreekt.** Met uit: de vraag na de laatste poging niet meer tonen, of zeggen "the student does not see the question again". |
| `show-solution` | Mag de kandidaat in de solution state brengen; default false (§7.19.4). Antwoorden worden "temporarily replaced by the correct values … (or NULL if none was declared)" (info§2.2.1). | Instelbaar, maar er is geen solution-weergave. `ItemAttemptSession.correctResponses` levert de waarden, ook die template processing zette. | **Ontbreekt.** Een knop *Show the solution* alleen als de instelling aan staat. Interacties zonder correct response tonen als "no solution". |
| `validate-responses` | Bij true mag de kandidaat pas inleveren met geldige antwoorden voor alle interacties. Geldt alleen in een part met individual submission (§7.19.7). | `Sitting.invalid` met de blokkerende `checkResponses`. Een eigen melding van de auteur gaat vóór. | ✓ voor een los item. In de toets geeft het model hem alleen door (`position`, lezing 5). De UI moet hem in individual afdwingen en in simultaneous negeren. |
| `allow-skipping` | Default true. Overslaan = alle responsen op default of NULL. Bij false mag de kandidaat niet **inleveren** voordat minstens één respons een niet-default waarde heeft. Een item zonder responsvariabelen kan niet worden overgeslagen. Alleen in individual (§7.19.6). | Niet in het scenario van een los item; dat is terecht, want het geldt alleen in een toets. In `createTestSession` weigert `next` alleen zolang er nog geen inzending is. | **Afwijking in het model:** (a) een inzending met alleen NULL- of defaultwaarden wordt geaccepteerd, terwijl de spec die juist moet weigeren; (b) een item zonder responsvariabelen moet zonder inzending verder kunnen. Voor model-dev. |
| `allow-comment` | Default false (§7.19.5). | Doorgegeven, niet getoond. | Mag weg uit de preview: er wordt niets mee gescoord. |

Verder bij de pogingen:
- **Defaults van responsen.** Responsen beginnen als NULL en krijgen hun default "at the start of the
  first attempt" (info§2.2.2.2).
  - `responseValues` in `sitting.ts` zet voor elke gedeclareerde respons die niet in `given` staat
    expliciet `null`. Daardoor ziet de engine NULL en niet de default (`processing.ts`, regel 163).
  - Geeft de player bij een onaangeraakte interactie geen waarde terug, dan rekent de engine verkeerd
    en verschijnt er onterecht *Players can differ*.
  - Advies: een respons die niet in `given` staat weglaten (dan neemt de engine de default). Een
    respons die de kandidaat leegmaakte, blijft NULL. Nagaan wat `handle.responses()` teruggeeft.
- **`duration`** loopt op over alle pogingen (info§2.2.2.2). *Try it* geeft per poging geen tijd
  mee, dus `duration` blijft 0.
  - Bij een `time-dependent` item met een regel op `duration` geeft de preview dan een ander
    resultaat dan een player.
  - Advies: de tijd van de poging meegeven (`submit(…, { duration })`).
- **Rapportage.** Bij een niet-adaptief item zonder limiet telt de eerste set outcomes; bij
  `max-attempts` > 1 de laatste (`reportedOutcomes`, ADR 0033 punt 3).
  - De kantlijn toont per poging de score. Dat mag, maar de regel "the score that counts" hoort
    `reportedOutcomes` te volgen.

### 6.2 Zichtbaarheid van feedback (`rp.itemFeedbackVisibility`; info§5.49, §5.52, §5.93, §7.19)
- Model: klopt met de outcome-regel.
  - Een `show`-element is zichtbaar als de outcome de identifier bevat (bij een container: als hij
    erin zit).
  - `show-hide="hide"` keert dat om. NULL bevat niets, dus een `hide`-element is dan zichtbaar.
  - Vóór de eerste poging is er geen modal feedback en volgt de geïntegreerde feedback de
    startwaarden.
  - Tijdens de pogingen vóór de laatste volgt de feedback de outcomes; `max-attempts="0"` telt als
    meer dan 1 (ADR 0033 punt 5).
  - Na de laatste poging met `show-feedback="false"`: geen modal feedback, en geïntegreerde feedback
    volgens de **defaults** (§7.19.3).
  - Testfeedback volgt `access` en `submission-mode` (info§5.157, ADR 0036).
- **Fout in de UI** (`app.css`, `.qe-player-host[data-feedback='off']`): als feedback uit staat,
  verbergt de CSS **alle** `qti-feedback-block`, `qti-feedback-inline` en `qti-modal-feedback`.
  - Dat is precies het "alles weg" dat ADR 0033 punt 2 afwijst. Een `hide`-element dat bij de
    defaults zichtbaar is, hoort zichtbaar te blijven.
  - Advies: per element de uitkomst van `itemFeedbackVisibility` toepassen (bijv. een
    `data-visible` per identifier), niet één schakelaar op de host.
- **Genest.** Feedback in feedback mag (info§5.49), en geneste elementen worden los beoordeeld.
  - De kantlijn kan "shown" zeggen voor een element in een verborgen ouder.
  - Advies: een element is alleen zichtbaar als al zijn feedback-voorouders zichtbaar zijn.
  - De spec zegt het voor interacties ("When an interaction is contained in a hidden feedback element
    it must also be hidden", info§5.49). Voor feedback volgt het uit het verbergen van inhoud.
- **Adaptief met `allow-review="true"`**: de code negeert `show-feedback` meteen na de afronding,
  niet pas in review.
  - De spec zegt het bij review ("should be ignored for adaptive items when allow-review is 'true'.
    When in the review state, the final values …", §7.19.3).
  - Het verschil is alleen zichtbaar als de preview na de afronding iets anders toont dan review.
    Dat doet hij niet, dus dit is geen fout. Wel een notitie voor *Try the test*.
- **Simultaneous**: "feedback cannot be seen during the test" (info§2.8.2). *Try the test* mag in
  een simultaneous part geen itemfeedback tonen tot het part voorbij is.
  - Adaptieve items zijn daar "not compatible": melden, niet uitvoeren.

### 6.3 `completionStatus` bij adaptieve items (`info§2.2.2.3`, ADR 0033 aanvulling)
- Model ✓:
  - `not_attempted` → `unknown` bij de eerste poging;
  - alleen de response processing verandert de waarde;
  - `completed` sluit een adaptief item;
  - een niet-adaptief item wordt alleen door `max-attempts` gesloten, nooit door `completed`.
- UI ✓: `doneDiffers` vergelijkt alleen bij een adaptief item en alleen als de player niet faalde
  (ADR 0052 herstel 1). Bij een niet-adaptief item vergelijkt hij niet. De kantlijn laat
  `completionStatus` buiten de outcomelijst en zegt het in woorden.
- Let op voor de bouw:
  - een adaptief item zonder regel die `completed` zet, sluit nooit. De preview moet dan een eigen
    *End the sitting* hebben. De spec staat dat toe: "candidate, time or exception" kan altijd
    sluiten (§2.2.2.3).
  - ADAPT-01 waarschuwt hier al statisch voor.

### 6.4 *Players can differ* (NULL tegenover 0; ADR 0018 aanvulling, ADR 0052 herstel 1)
- ✓:
  - `differs` vergelijkt `SCORE` als getal of NULL, dus NULL tegenover 0 telt als verschil;
  - een player die faalt, geeft "The player stopped: …" en geen verschil tussen players;
  - een verschil in feedback per element wordt alleen genoemd als feedback niet uit staat.
- **Fout in het logboek:** `logPlayerDifference` schrijft `engine: entry.score ?? 0`. Een NULL van
  onze engine komt zo als 0 in het log, terwijl juist dat verschil voor de conformance-tester telt.
  Moet `null` blijven.
- **Afwijking van ADR 0018 punt 2:** de kantlijn geeft NULL-score en *Players can differ* als twee
  regels. Het besluit vraagt om één melding met de fix (de vorm van het template, `qti-is-null` →
  0).
- **Template-items worden niet vergeleken**, omdat de player zelf trekt. Dat is juist zolang de
  player niet dezelfde waarden krijgt. Wel in de kantlijn zeggen dat er dan niet vergeleken is,
  zodat het ontbreken van de melding niets betekent.
- Alleen `SCORE` wordt vergeleken. Andere outcomes (bijv. `FEEDBACK`) staan alleen in de details.
  Dat volgt ADR 0052 ("bij elk scoreverschil").

### 6.5 Tijdslimieten en `timeFactor` in *Try the test* (info§2.8.5, §7.40, impl§4.3, impl§5.2.4)
> Bijgewerkt: het advies hieronder is besloten in ADR 0052 en gebouwd. `timeFactor` bestaat niet
> meer; `TestSessionOptions.extraTime` (`rp.ExtraTime`: multiplier, fixed minutes of unlimited)
> schaalt alleen max-time, op alle niveaus.

- Model ✓ (getest; matrix na e987430):
  - de klok komt van buiten, de spec-lezingen a–d staan in `test-session.ts` punt 6;
  - `allow-late-submission` (§7.40.3);
  - min-time geldt voor secties en items alleen bij linear, en altijd voor part en toets (§7.40.1,
    §2.8.5);
  - `createScaledClock` en `createManualClock` laten de auteur tijd versnellen of springen.

  Wat de UI moet laten zien:
  - de effectieve limieten (`time()`) naast de gedeclareerde (`position.timeLimits`);
  - de vergrendeling (`position.locked`);
  - `rp.min-time-not-reached`;
  - `rp.late-submission-accepted`.
- **PNP en extra tijd.** info§2.8.5 zegt alleen "the durations may be changed depending on the
  relevant accessibility values". `additional-testing-time` (AfA PNP 3.0, impl§5.2.4) kent drie
  vormen: `time-multiplier`, `fixed-minutes` of `unlimited`, en de default is `unlimited`.
  - `timeFactor` dekt alleen `time-multiplier`. Advies:
    - **unlimited**: max-time niet afdwingen; min-time blijft;
    - **fixed-minutes**: de minuten bij de max-time van de toets optellen. Het voorbeeld in
      impl§5.2.4 gaat over de toetstijd: "original testing time is 60 minutes … 90 minutes".
  - **Open in de spec:**
    - of de extra tijd ook geldt voor part, sectie en item;
    - of ze ook geldt voor **min-time**.

    `timeFactor` schaalt nu min-time én max-time op alle niveaus. Extra tijd op een min-time laat
    de kandidaat langer wachten, en dat is geen ondersteuning. Advies: alleen max-time schalen, op
    alle niveaus. Dat is een besluit voor de lead.
  - Een gelezen PNP zonder `additional-testing-time` geeft factor 1, niet `unlimited`. De default
    van impl§5.2.4 geldt alleen als het element er staat zonder keuze. Volgens de XSD kan dat niet,
    want de choice is verplicht.
- Ook in de toets geldt simultaneous = één poging per item, en geen feedback tijdens het part
  (info§2.8.2; §6.2 hierboven).

### 6.6 Samengevat voor de bouw
Fouten (spec of ADR wijkt af):
1. Feedback-uit-CSS verbergt alle feedback (§6.2).
2. Het log schrijft NULL als 0 (§6.4).
3. `allow-skipping` in het model: inzending met alleen default of NULL, en items zonder responsen
   (§6.1; model-dev).
4. `attemptsLeft` na een hintpoging (§6.1).
5. Defaults van responsen overschreven met NULL (§6.1).

Ontbreekt nog:
- de review- en solution-weergave volgens `allow-review` en `show-solution`;
- `duration` per poging;
- *End the sitting* voor een adaptief item;
- de melding "niet vergeleken" bij template-items;
- `validate-responses` en simultaneous-feedback in *Try the test*.

Besloten (lead, 2026-12-05; aanvulling ADR 0052):
- extra tijd: alleen max-time op alle niveaus, `unlimited` dwingt geen max-time af, `fixed-minutes`
  op de max-time van de toets (§6.5);
- NULL-score en *Players can differ* als één regel met de fix (§6.4).
