# Variant C (stap 11) — kaart: waar zit elk onderdeel van preview en validatie

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Bron voor volledigheid:
[../spec-brief.md](../spec-brief.md) en [../brief.md](../brief.md).

"QTI names" is de schakelaar in de werkbalk (ADR 0012); wat alleen dan zichtbaar is, staat zo
aangegeven.

## Leeswijzer

| Deel | Waar | Wat erin zit |
|---|---|---|
| **Page** | weergave (werkbalk) | de vraag als document, met golflijntjes onder wat niet klopt en *Behind the page* voor wat een kandidaat niet ziet (antwoorden, resultaten, regels) |
| **Kantlijn** (*Notes on this question*) | rechts naast de pagina, in Page | één kaartje per melding: ernst, soort, zin, de oplossing als knop, *Show where*, *Why* |
| **Try it** | weergave, `F5` (heen en terug) | de vraag zoals een kandidaat hem krijgt |
| **Kantlijn** (*What happened*) | rechts naast de pagina, in Try it | het verslag: het begin van de afname, elke poging, elk geweigerd antwoord |
| **De zin** | boven de pagina, in Try it | "You try this as [a student] with [1 attempt] · feedback stays … · no support …" |
| **Properties of this sitting** | rechts, in Try it | het hele scenario, in vijf groepen |
| **Properties** | rechts, in Page | per interactie *Valid answer* |
| **Checkup** | eerste regel van het pakketpaneel, werkbalk, statusbalk | alle meldingen van het pakket, per soort of per vraag |
| **Statusbalk** | onder | deze vraag (klik = `F8`) · het pakket (klik = Checkup) · laatste melding · "Checking 96 of 208…" |

## 1. De itemsessie (spec-brief §1)

| Spec | Waar |
|---|---|
| Begin: template processing | *What happened* › *A new sitting*: "Numbers of this sitting: A = 4, B = 3"; de pagina toont de waarden |
| Begin: vooringevulde defaults | *A new sitting*: "Filled in before the student begins: …"; het antwoord staat al in de vraag |
| Poging, `numAttempts` | onder de vraag "Attempt 2 of 3"; kop van elk kaartje *Attempt n*; *Details* › numAttempts |
| `duration` (alleen bij `time-dependent`) | *Details* › duration, alleen bij een tijdsafhankelijke vraag |
| Einde poging: response processing | *Hand in* (`Ctrl+Enter`); het kaartje van de poging |
| Alle outcomes na RP | kaartje › **Score**; *Details for the test constructor* › tabel *Result · Before · After* (wat veranderde is vet) |
| Welke regels zijn uitgevoerd | *Details* › *Rules that ran*: per voorwaarde welke tak ("Took: else: FEEDBACK := “wrong”"), per toekenning wat is opgeslagen; met QTI names het pad en de elementnaam. Uit de trace van de engine. |
| Niet-adaptief: outcomes terug naar default | *Details*: "the results start from their starting values each attempt" |
| Adaptief: outcomes blijven | *Details*: "the results keep their values between attempts" |
| Feedback: modal, block, inline; getoond en verborgen | op de pagina alleen wat getoond wordt (pop-up als kader onder de vraag); in het kaartje **Shown** / **Not shown** per feedback, met de reden |
| Adaptieve cyclus, `completionStatus` | de zin: "attempts until it is right"; kaartje: "Not completed yet: the question can be answered again" / "the question says it is completed"; *Details* › completionStatus |
| End attempt (`qti-end-attempt-interaction`, `count-attempt`) | de knop werkt in de vraag; kaartje *Hint asked (costs no attempt)* |
| Closed | "This sitting is closed" onder de vraag; antwoorden staan vast |
| Review | *Look back (review)*: eigen antwoorden, niets te wijzigen |
| Solution | *Show the solution*: de juiste antwoorden ingevuld en gemarkeerd; "No right answer is stored for this part" waar er geen is |
| Opnieuw | *Start again* (`Shift+F5`) |
| Suspended | niet gesimuleerd (zie rationale) |

## 2. Instellingen (spec-brief §2)

Alles in *Properties of this sitting*; wat er het meest toe doet ook in de zin boven de pagina.

| Spec | Waar |
|---|---|
| Standaardscenario los item (ADR 0015) | de eerste alinea van Properties: de spec-defaults, met feedback, review en solution aan; de zin boven de pagina zegt het |
| `max-attempts` (1, n, 0 = onbeperkt; genegeerd bij adaptief) | *Rules of the sitting* › *Attempts*; ook in de zin. Bij een adaptieve vraag: "until it is right (this question repeats itself)" |
| `show-feedback` | ☑ *Show feedback after the last attempt*. Uit (ADR 0033, aanvulling 2026-12-04): tijdens de pogingen vóór de laatste blijft feedback komen; na de laatste geen pop-up, en de tekst zoals bij het begin van een poging (naar de beginwaarden van de outcomes). Bij één poging zeggen Properties en de zin: "No feedback: there is only one attempt and feedback after it is off." Bij een adaptieve vraag met review aan: "feedback stays, whatever this says". |
| `allow-review` | ☑ *Let the student look back (review)* |
| `show-solution` | ☑ *Let the student see the solution* |
| `validate-responses` | ☐ *Refuse an answer that is not valid* |
| `allow-skipping` | ☑ *Allow handing in nothing* |
| Geldig antwoord: `min-choices`, `max-choices`, `min-associations`, `min-strings`, `required`, `pattern-mask` | altijd gecontroleerd. Rule uit: het kaartje van de poging zegt "The answer has 1 choice; the question asks at least 2. This sitting accepts that." Rule aan: kaartje *Not handed in* en de melding onder de interactie |
| `data-min-selections-message`, `data-max-selections-message`, `data-patternmask-message` | de melding onder de interactie, met "the question’s own words" of "no words of its own: every player says this differently"; instellen in Page › Properties › *Valid answer* › *Said when too few / too many / the form is wrong* |
| `match-min`, `min-plays` | zelfde plek en vorm; niet in het prototype (geen match- of media-interactie getekend) |
| `shuffle` met `fixed` | *A new sitting*: "The choices stand in a drawn order; “None of these” keeps its place"; *Draw again* (`F9`) schudt opnieuw |
| Templatewaarden opnieuw trekken | *Numbers and order* › *Draw again* (`F9`), ook in de werkbalk; teller "Draw 3" |
| Templatewaarde vastzetten (ADR 0014 "Lock values") | *Numbers and order* › tabel *Value · Now · Fix at*: een getal typen zet vast, leegmaken laat los |
| Constraint na 100 pogingen niet waar | kaartje *Numbers that cannot be drawn*: welke voorwaarde, wat je vastzette, knop *Let A go free*; ook meteen in de statusmelding |
| `QTI_CONTEXT` en eigen contextvariabelen | *Values from outside*: een veld per `qti-context-declaration` en *Student*, *Test*, *System* |
| PNP-supports ("Simulate PNP") | *Support this student has*: een vinkje per support waarvoor de vraag iets heeft (spoken, glossary-on-screen, keyword-translation, long-description, sign-language, …) |
| – catalog-inhoud zichtbaar | op de pagina bij het woord: "read aloud as: “…”", de definitie onder de alinea, de vertaling erachter |
| – `qti-keyword-emphasis` | ☐ *Keywords emphasised* |
| – `data-qti-suppress-tts` | ☐ *Read aloud (text to speech)*: het deel is doorgestreept met "not read aloud" |
| `view` van rubric blocks | *Looking as* (student, scorer, author, proctor, tutor, test constructor), ook in de zin; in Page staat bij het blok "Only for: the scorer" |
| `view` van outcomes | *Details* › de tabel: "(only for scorer)" achter de naam |
| Taal bij card-entries | *Language of the support* (alleen als een kaart meer talen heeft) |

## 3. Toetsniveau (spec-brief §3)

Niet in deze stap (ADR 0015). De plek is dezelfde: Try it op een toets-tab, met de regels van de toets
ingevuld in *Rules of the sitting* in plaats van instelbaar.

## 4. Wat de preview niet bewijst (spec-brief §4)

| Spec | Waar |
|---|---|
| Eén player, anderen kunnen verschillen | vaste regel bovenaan *What happened*: "One player’s view. Another player may place and style things differently; the scores and the rules below come from the editor’s own engine." |
| Score van de player wijkt af van onze engine (open punt 3) | een kaartje in *What happened* onder de poging: "This player reports another score (…). Players can differ; the difference is logged." Niet in het prototype: de player is hier een stand-in. |
| `qti-custom-operator` | melding *Cannot be tried here* (soort *Note*, "seen while trying") in de kantlijn van Page en aan het begin van elke afname |
| PCI zonder module, `qti-custom-interaction` | dezelfde melding; op de pagina een kader "(not drawn …)" |
| CAT | toetsniveau, niet in deze stap |

## 5. Validatie (spec-brief §5, brief punt 5 en 6)

| Onderdeel | Waar |
|---|---|
| Laag 1, XSD (`checkSerializable`) | kaartje met rechtsboven "not valid QTI"; *Why*: "The file would not be valid QTI" |
| Laag 2, regelcatalogus (`validate`; het actuele aantal regels staat in `docs/validatieregels.md`) | kaartje; soort in gewone woorden (*Picture without a description*), de zin van het model |
| Laag 3, preview-signalen (`previewSignals`: FB-01, onhaalbare constraint, NULL-score, niet voorvertoonbaar) | kaartje met rechtsboven "seen while trying"; filter *Seen while trying* |
| Upgrade van 3.0.0 (ADR 0006) | eigen soort *Updated*; filter *Updates*; telt niet mee als fout of waarschuwing |
| Ernst | *Error* (rood), *Warning* (amber), *Note*, *Updated*; rand van het kaartje, golflijn in de pagina, teller in pakketpaneel en statusbalk |
| Regel-id en `specRef` | *Why* › "Rule `FB-01` · Information Model §5.93 …" (in de bouw een link naar de paragraaf); met QTI names ook het pad |
| Wiens regel | *Why*: "The QTI specification asks this" of "Advice of this editor. The QTI specification allows it" |
| De drie gevallen van ADR 0007 (PCI-02, MINMAX-04, BIND-02) | *Why*: "A strict checker (the Schematron that comes with QTI) rejects this; the specification itself allows it." |
| Klik naar het element | *Show where* (of `Enter` op het kaartje): focus op het ding in de pagina; `Enter` daar gaat terug naar het kaartje. Wat niet op de pagina staat, staat onder *Behind the page* |
| Oplossing waar die bestaat | knoppen in het kaartje (zie de tabel hieronder); waar tekst nodig is een veld in het kaartje |
| Alle van één soort | *Same kind together* › "…, all 7"; in de Checkup over het hele pakket |
| Doorlopend op de achtergrond (ADR 0005) | na elke wijziging opnieuw; het pakket in stukjes ("Checking 96 of 208…") terwijl je werkt |
| Volledig bij opslaan | `Ctrl+S`: "Saved. Everything is checked: … Saving is never refused" |
| `F8` / `Shift+F8` | volgende/vorige error van deze vraag in de volgorde van de pagina; zijn er geen, dan de waarschuwingen; is de vraag schoon, dan de volgende vraag met een fout |
| FB-01: waarom verschijnt het niet | in Page: de zin plus "The rules only ever make it “right” or “wrong”"; in Try it: "Not shown … — FEEDBACK is “wrong”, not “incorrect”. It never will: …" met de reparatie ernaast; *Why* toont welke regels wel en niet liepen |
| NULL-score | kaartje van de poging: "the score is empty, not 0: no rule gave it a value"; als melding *Empty score* |
| 30 meldingen in één item | boven 12 staan dezelfde soort bij elkaar (16 kaartjes voor 32 meldingen); filter *Errors / Warnings / …*; `F8` opent de groep waar hij in moet zijn |
| 200 items in een pakket | *Checkup*: per soort één rij met "16 places in 10 questions"; *by question*; filter; het pakketpaneel toont per vraag het aantal en zet in de bank de vragen met fouten bovenaan |
| Export geblokkeerd bij errors, opslaan nooit (ADR 0013) | *Why* bij elke error; onderaan de Checkup |

### Oplossingen in het prototype

De oplossingen komen uit het model (`fixesFor`, `applyFix`); het prototype toont en past ze toe.

| Regel | Knop |
|---|---|
| ALT-01 | veld *What the picture shows* + *Save the description* · *It is decoration* (ook voor alle) |
| MINMAX-01 | *At most n* · *At least n* |
| ID-01 | *Give it an identifier of its own* (ook voor alle) |
| AUTH-02 | *Remove the empty choice* (ook voor alle) |
| AUTH-08 | *Remove the empty feedback* (ook voor alle) |
| ARIA-02 | *Take the role off* (ook voor alle) |
| OUTCOME-01 | *Make it 5* · *Take the mastery value off* |
| EXT-01 | *Make “nl” the language of the question* · *Take it off* |
| AUTH-16 | keuzelijst + *Set the language* |
| BIND-03 | *Allow one choice only* · *Let the answer hold several choices* |
| FB-01 | *Show it when FEEDBACK is “wrong”* (een knop per waarde die de regels wel geven) |
| overige | *Show where* en *Why*; in de bouw gaat *Show where* naar de editor van stap 2–7 voor dat onderdeel |

## Niet in het prototype (wel in het ontwerp)

- De echte player (`qti-components`, ADR 0001): de vraag is hier getekend door een stand-in die
  alleen keuze, tekstinvoer, de eindknop, feedback, rubric blocks en printed variables kent.
- De melding "players can differ" bij een afwijkende score.
- Een link van *Why* naar de spec-paragraaf.
- Oplossingen voor de regels die hier alleen *Show where* hebben.
