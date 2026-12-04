# Kaart — stap 11 preview en validatie, variant A "Try it like a student, with the receipt beside it"

Waar elk onderdeel uit `spec-brief.md` in de UI zit. Twee toestanden van hetzelfde document in de schil van
ADR 0012, zoals Word een bewerk- en een leesweergave heeft:

- **Editing** met rechts het paneel **Problems** (Word's *Editor*-paneel): bovenaan één probleem als kaart
  (wat, waar, oplossingen, *Why?*, Previous/Next), daaronder de hele lijst, gegroepeerd per soort. Op de
  pagina golflijnen: rood voor errors, oranje voor warnings. F8 / Shift+F8 loopt erdoor.
- **Preview** (Ctrl+F2, Esc terug) met rechts **What happened**: per poging een bonnetje (antwoord, score,
  welke feedback wel en niet en waarom, de regels die liepen, alle waarden).

Links het pakket (ADR 0012) met tellers per item en **Check package**. Het standaardpad toont alleen de
scenarioregel als zin; de rest zit achter *Scenario…* en *Simulate PNP…*.

Legenda: **✓** = klikbaar in het prototype (en getest); **schets** = plek en vorm vastgelegd, niet nagebouwd.
**stand-in** = klikbaar, maar het prototype doet zelf wat in de app een ander onderdeel doet (genoemd).

## 1. De itemsessie (`info` §2.2)

| Spec | UI | Gedrag |
|---|---|---|
| initial | ✓ Preview opent met de eerste keuze in focus; rechts "Answer as a student and press Submit" | `createItemSession`; status en `numAttempts` staan bovenaan het bonnetje |
| template processing bij begin | ✓ regel **Values (draw n)** boven het item met elke templatewaarde | alleen zichtbaar als het item templatevariabelen heeft |
| defaults van responsevariabelen | schets: vooringevulde waarde in de interactie met het label "Filled in beforehand (default)" | geen voorbeelditem met een response-default |
| poging, `numAttempts` | ✓ **Submit answer** + "Attempt 2 of 3"; bonnetje per poging, nieuwste boven | `session.submit()`; scores uit de engine |
| `duration` (time-dependent) | schets: "Time 0:42" naast de pogingteller, alleen bij `time-dependent="true"`; anders TIME-01 in Problems | |
| einde poging: RP, outcomes terug naar default | ✓ bonnetje: **Score x of y**, **All values** (tabel van alle outcomes, `completionStatus`, `numAttempts`) | uit `submit().outcomes` |
| welke regels liepen | ✓ **How the score was worked out**: "Not true: …", "So “otherwise” applies", "→ FEEDBACK becomes WRONG"; standaardsjabloon als "Standard rule match_correct" | trace van de engine, zinnen met `sayExpr` (formulenotatie stap 4, ADR 0034) |
| feedback modal/block/inline, `show-hide` | ✓ modal als blok onder de vraag; block/inline op hun plek; in het bonnetje per feedback **Shown** / **Not shown: needs FEEDBACK = CORRECT; FEEDBACK is WRONG** | zichtbaarheid volgens `show-hide` en outcome (`info` §5.93/5.49/5.52) |
| adaptief, `completionStatus` | ✓ deels: Attempts wordt "until complete (adaptive)" en max-attempts wordt genegeerd; status staat in het bonnetje | geen adaptief voorbeelditem; de engine-sessie doet het al |
| end attempt-interactie | schets: knop in de studentweergave; in het bonnetje "Ended with: [knoptekst]" | geen voorbeelditem |
| closed | ✓ "The item is closed."; invoer vergrendeld | `session.state === 'closed'` |
| review | ✓ **Review** (knop onder het item en in de werkbalk *Show*): eigen antwoorden, vergrendeld | alleen na sluiten en met allow-review |
| solution | ✓ **Show the solution**: correcte antwoorden ingevuld en gemarkeerd; "This question has no correct answer to show." waar er geen is | correct response uit de declaratie of uit template processing |
| suspended | schets: geen knop; een preview pauzeert niet | |

## 2. Scenario's (`info` §7.19, ADR 0015)

| Spec | UI | Gedrag |
|---|---|---|
| standaardscenario los item | ✓ scenarioregel "**As a student**: 1 attempt · feedback shown · review · solution" | ADR 0015: max-attempts 1, show-feedback aan, allow-review aan, show-solution aan; **Preview defaults** zet terug |
| `max-attempts` (1, n, 0 = onbeperkt) | ✓ keuzelijst **Attempts** in de scenarioregel (1, 2, 3, 5, unlimited) en in de dialoog | wijzigen start de preview opnieuw |
| `show-feedback` | ✓ *Scenario…* › "Show feedback after each attempt" | uit: bonnetje zegt "Would show (feedback is off)" |
| `allow-review` | ✓ *Scenario…* › "Student may review the answers afterwards" | uit: knop Review verdwijnt |
| `show-solution` | ✓ *Scenario…* › "Student may see the solution" | uit: knop Solution verdwijnt |
| `validate-responses` | ✓ *Scenario…* › "Check answers first: refuse an answer that breaks the rules of the question" | zie §3 |
| `allow-skipping` | schets: in *Scenario…*, alleen relevant in een toets (stap 8) | |
| shuffle (met `fixed`) | ✓ werkbalk **Shuffle again** (alleen bij een interactie met shuffle) | `fixed`-keuzes blijven staan |
| templatewaarden trekken | ✓ **Draw again (F9)**, ook in de werkbalk | nieuwe seed; status noemt de nieuwe waarden |
| templatewaarde vastzetten | ✓ **Lock** per waarde; vastgezet wordt het een invulveld | de preview draait een kopie waarin de waarde default is en niet getrokken wordt (ADR 0014) |
| constraint na 100 pogingen niet waar | ✓ rode regel onder de waarden: "No template values found: after 100 draws the condition “A is less than B” was never true with A locked at 9" + in Problems onder *Found when trying* met fix **Unlock A** | preview-signaal PREV-01 |
| `QTI_CONTEXT` en eigen contextvariabelen | schets: *Scenario…* › **Context values**, een invulveld per contextvariabele | het dialoogveld zegt nu "This item reads no context values" |
| PNP-supports | ✓ **Simulate PNP…** (werkbalk, menu Review): snelkeuzes *Reads aloud*, *Needs word help*, *No supports* en losse supports | ADR 0043 punt 5: presets én losse supports |
| `view` | ✓ *Scenario…* › **See it as** (candidate, scorer, author, tutor, proctor, testConstructor) | schets: rubric blocks/outcomes met `view` tonen of verbergen (geen voorbeelditem) |
| taal van card-entries | ✓ *Scenario…* › **Language of alternatives** | schets: kiest de `qti-card-entry` met die `xml:lang` |
| toetspreview | niet in deze stap (ADR 0015 punt 2) | |

## 3. Geldig antwoord (`info` §7.19.7)

| Spec | UI | Gedrag |
|---|---|---|
| `min-choices` | ✓ te weinig keuzes + Submit → melding in de studentweergave (focus erop), bonnetje "Not accepted: 1 choice, at least 2 needed (min-choices). The attempt does not count." | stand-in: de pagina telt; de engine heeft nog geen geldigheidsfunctie |
| `data-min-selections-message` | ✓ die tekst is de melding; het bonnetje noemt het attribuut | zonder attribuut: "the player’s own message: players differ here" |
| `data-max-selections-message` | schets: een player toont het bij te veel keuzes; in het bonnetje op dezelfde plek | |
| validate-responses uit | ✓ antwoord telt; bonnetje: "Accepted because answers are not checked first. With “Check answers first” on, the student would see: …" | |
| `min-associations`, `min-strings`, `required`, `pattern-mask` + `data-patternmask-message`, `match-min`, `min-plays` | schets: hetzelfde blok "Not accepted" met het attribuut en de melding | vraagt de geldigheidsfunctie in `qti-model` (zie rationale) |

## 4. Interoperabiliteit (spec-brief §4)

| Spec | UI | Gedrag |
|---|---|---|
| één player | ✓ balk boven het item: "One player (qti-components). Other players may lay this out differently; the scores come from the editor’s engine." | stand-in: het prototype tekent de studentweergave zelf; de app gebruikt `qti-components` (ADR 0001) |
| verschil player ↔ engine | schets: in het bonnetje "The player reported 0.5; the editor’s engine 1. Players can differ." + log voor de conformance-tester | ADR 0015 punt 3 |
| `qti-custom-operator` | ✓ item "Capital, marked by a custom operator": balk "Not previewable: …" in de preview, PREV-03 in Problems | waarde wordt NULL; feedback die daardoor nooit verschijnt krijgt de oorzaak erbij en **geen** gegokte fix |
| PCI zonder module, `qti-custom-interaction` | schets: grijs blok op de plek van de interactie "This custom interaction cannot be shown here" + PREV-03 | `previewSignals({ canLoadModule })` |
| CAT | niet in deze stap | |

## 5. Problems: drie lagen in één lijst

| Spec | UI | Gedrag |
|---|---|---|
| laag 1 XSD | ✓ soort **Errors**, regel *Valid QTI* (`XSD`) | `checkSerializable` |
| laag 2 regelcatalogus | ✓ soorten **Errors**, **Warnings**, **Notes** volgens de ernst in de catalogus | `validate`; tekst uit `formatMessage`, titel per regel (in de app via i18n-sleutels) |
| laag 3 preview-signalen | ✓ soort **Found when trying** | `previewSignals` met voorbeeldantwoorden: leeg, het correcte antwoord en elke keuze |
| FB-01 | ✓ statisch (warning) + bevestigd door proberen: "Confirmed when trying: it did not appear for any of 6 example answers (NULL, CORRECT…)"; zonder statische melding: "This feedback never appeared in 6 tries" | signaal per run, de UI neemt de doorsnede over alle runs |
| onhaalbare constraint (PREV-01) | ✓ zie §2 | |
| NULL-score (PREV-02) | ✓ tekst "SCORE stays empty (NULL) after an answer…" | getoond als het signaal komt |
| niet voorvertoonbaar (PREV-03) | ✓ zie §4 | |
| expressies buiten hun domein | schets: onder *Found when trying* als het signaal er is | geen signaal in de engine |
| ernst | ✓ stip en kleur per soort; kaart met gekleurde rand; tellers in de soortknoppen | |
| regel-id + `specRef` ("waarom") | ✓ regel-id rechts in elke rij en in de kaartkop; **Why?** met de laag, de gevolgen ("can be saved, but not exported for delivery") en links naar de spec-paragrafen | |
| drie gevallen letterlijke Schematron (PCI-02, MINMAX-04, BIND-02 record) | ✓ *Why?* toont dan "Valid by the spec; a literal reading of the Schematron rejects it. We follow the spec (ADR 0007)." | `literalSchematron` van de melding; geen voorbeelditem |
| klik naar het element | ✓ rij of F8 → het element krijgt een kader op de pagina en scrolt in beeld; klik op een gemarkeerd element opent zijn kaart | paden uit de validatielaag |
| oplossing waar die bestaat | ✓ knoppen op de kaart: FB-01 (feedback koppelen aan een waarde die RP zet), CAT-01 (link weghalen; **Remove all 6 broken links**), BIND-01 (**Declare R9 (a text answer)**), MINMAX-01 (eerst de oplossing die bij het antwoordtype past), INLINE-01, OUT-01, AUTH-16 (taal kiezen, nooit raden: ADR 0043), PREV-01 | Ctrl+Z draait terug; focus gaat naar het volgende probleem |
| geen oplossing | ✓ "No automatic fix: go to it and change it yourself." | |
| doorlopend op de achtergrond | ✓ lijst, golflijnen en tellers volgen elke wijziging | |
| volledig bij opslaan | ✓ Ctrl+S: "Saved and checked: 7 errors left; the item cannot be exported for delivery until they are fixed." | opslaan mag met errors, export niet (ADR 0013) |
| upgrades van 3.0.0 | ✓ eigen soort **Updated to 3.0.1** met uitleg | `asiVersionOf`; `serializeItem` schrijft 3.0.1 |
| voorkomen gaat voor melden | — | de editors van stap 2–7 voorkomen BIND-02/03, MINMAX-*; de lijst is voor wat overblijft en voor import |

## 6. Schaal

| Situatie | UI | Gedrag |
|---|---|---|
| item met 30 meldingen | ✓ soortknoppen als filter (bijv. warnings verbergen), lijst gegroepeerd per soort, één kaart tegelijk, F8 | dezelfde melding zesmaal: één knop voor alle |
| pakket met 200 items | ✓ **Check package (200 items)** opent een blad: samenvatting in één zin, tabel alleen met items met problemen (filter: errors / all), **Group: By problem** geeft één rij per regel met het aantal items; **Open** per item | 200 items in het geheugen gemaakt en gevalideerd |
| pakketlijst | ✓ tellers error/warning per item, met tekst voor schermlezers | |

## 7. Toetsenbord en schil

| Wat | UI |
|---|---|
| Preview / terug | ✓ Ctrl+F2, Esc; werkbalk *Preview as a student* / *Back to editing* |
| Problemen | ✓ F8 / Shift+F8; statusbalkknop "16 errors, 15 other" (F8) |
| Trekken | ✓ F9 |
| Gebieden | ✓ F6 / Shift+F6 |
| Menu's | ✓ File (Save, Check package, Show QTI), Edit (Undo), View, Review (problemen, Simulate PNP, Scenario), Help (sneltoetsen) |
| Statusmeldingen | ✓ één `role=status` |
