# Variant C (stap 5) — kaart: waar zit elk element en attribuut van feedback

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Bron voor volledigheid:
[../spec-brief.md](../spec-brief.md).

## Leeswijzer

| Deel | Waar | Wat erin zit |
|---|---|---|
| **Situatiebalk** *Show as* | boven het vel | de Show-standen van ADR 0019, zichtbaar als rij: *Author (everything)* · *Before answering* · *Question 1 is right* · *… is wrong* · elke voorwaarde waar feedback aan hangt · *New situation…*. Het getal op een situatie is het aantal feedbacks dat die leerling ziet. |
| **Het vel in een situatie** | het vel | wat die leerling ziet: het antwoord is ingevuld, feedback die geldt staat er, feedback die niet geldt is één regel ("Not shown in this situation: feedback shown when … Show everything"). Typen gaat door. |
| **Insert feedback** | werkbalk, `Ctrl+Alt+F`, `Shift+F10` op een blok | maakt feedback voor de situatie waarin je kijkt (in *Author*: voor de vraag waarop je staat) |
| **De zin op de feedback** | bovenaan elk feedbackblok | "Shown [when] [the answer to question 1] [is wrong], as a [message after handing in]": de voorwaarde en de soort als velden |
| **Dock › Feedback** | tabblad naast *Problems* | alle feedback van het item: wanneer, hoe, tekst, en in welke situaties ze te zien is; een rij springt naar het blok |
| **Scoring › Rules** | weergave *Scoring* (werkmap van ADR 0034) | de groep **Feedback** na de scoring, met de kolom *For feedback* (welk blok een regel bedient); bij eigen regels *Add a feedback rule…* |
| **Try it** | werkbalk, `Ctrl+Shift+F2` | echte pogingen met de item-sessie; feedback verschijnt en wordt aangekondigd |
| **Properties** | rechts | het volledige formulier van de gekozen feedback, met wat er in het bestand staat |

## Het mechanisme (spec-brief "Het mechanisme")

| Spec | Waar |
|---|---|
| `outcome-identifier` (SHOW-01: identifier, single/multiple) | Nooit getypt. Volgt uit de voorwaarde; Properties › *3 · In the file › Outcome* toont hem. De editor declareert de outcome zelf, altijd met base-type identifier. |
| `identifier` | Nooit getypt. Properties › *In the file › Value*. Bij eigen regels kiest de auteur een **naam** (*the rules mark “Both right”*); de editor maakt er de identifier van. |
| `show-hide` | In de zin: *Shown [when / unless]*; Properties › *1 · Shown*. Op een message wordt het altijd geschreven (geen default), op block en inline alleen bij `hide`. |
| De regel die de outcome zet | Scoring › Rules › groep *Feedback*; Properties › *Show the rule in the Rules tab* |
| FB-01 (nooit of altijd zichtbaar) | Dock › Feedback: "no situation" in de kolom *Seen in*; waarschuwing in Problems met de reden (geen juist antwoord; geen regel zet dit) |

## De voorwaarden in gewone taal, en wat de editor ervoor schrijft

| In de zin | Outcome · waarde | Regel (groep Feedback, na scoring en lookups) |
|---|---|---|
| *the answer to question n is right* | `FEEDBACK` · `<rid>_RIGHT` | if (de scoringstoets van die vraag: `qti-match`, of `qti-equal` met marge): `FEEDBACK := multiple(FEEDBACK, <rid>_RIGHT)` |
| *… is wrong* | `FEEDBACK` · `<rid>_WRONG` | if `and(not(isNull(R)), not(toets))` — een leeg antwoord is niet "fout" |
| *… is not given* / *is given* | `FEEDBACK` · `<rid>_EMPTY` / `_ANSWERED` | if `isNull(R)` / `not(isNull(R))` |
| *… is “km”* (dit antwoord), en *A line in every answer* | `FEEDBACK_<rid>` · de identifier van de keuze | één regel per vraag: `FEEDBACK_<rid> := R` (de outcome heeft de cardinality van de respons) |
| *the score is at least / less than n* | `FEEDBACK` · `SCORE_AT_LEAST_n` / `SCORE_BELOW_n` | if `gte(SCORE, n)` / `lt(SCORE, n)` |
| *the student pressed “Show hint”* | `FEEDBACK` · `HINT_<rid>` | de hintregel van ADR 0029 §2a |
| *the rules mark “naam”* (eigen regels) | `FEEDBACK` · de identifier uit de naam | de regel van de auteur: *Add the mark … to FEEDBACK* |

Met hintknoppen (adaptief, ADR 0029 §2a) staan de feedbackregels over antwoorden binnen de
voorwaarde "geen hintknop gebruikt": een hint vragen met een fout antwoord ingevuld verraadt dan
niets, en na de gewone inzending is het item af.

## De elementen (spec-brief "De elementen")

| Spec | Waar |
|---|---|
| `qti-modal-feedback` | *Insert feedback › Message after handing in*; staat onderaan het vel in de lijst *Messages after handing in* (het heeft geen plek in de tekst) |
| – `title` | veld *Title of the message* op het blok; Properties › *Title*; de hulptekst zegt dat de player hem mag weglaten |
| – `show-hide` verplicht | altijd geschreven |
| – `qti-content-body` (verplicht in 3.0.1) | de tekst van het bericht; altijd geschreven. Een geopend 3.0.0-bestand zonder body wordt zichtbaar opgewaardeerd (ADR 0006; alleen in deze kaart) |
| – geen interacties, geen feedback erin | Properties › *As* zegt het; in de bouw biedt het vlak ze daar niet aan (ADR 0019) |
| `qti-feedback-block` | *Insert feedback › Block on the page, here*: na het blok waarop je staat |
| – in een keuze of in gap-match/hottext-inhoud | via het vlak (ADR 0019); het prototype laat in een keuze alleen inline zien |
| – `qti-content-body` | de tekst van het blok |
| `qti-feedback-inline` | *Insert feedback › In the line of text, here* (aan het eind van de alinea), en *A line in every answer* (in elke `qti-simple-choice`) |
| – geen blok erin | Properties › *As* zegt het; omzetten naar inline meldt het |
| `qti-feedback-block` in een `qti-template-block` | zelfde blok, binnen een template-blok (stap 6); geen eigen scherm |
| `qti-test-feedback` (`access`, …) | *Insert feedback › Feedback on a whole test*: uitgeschakeld met de verwijzing naar stap 8; Properties van het item noemt het |
| `qti-stylesheet`, `qti-catalog-info`, `class`, `id`, `label`, `data-*`, `aria-*` | Properties › *4 · More › Style sheets, catalog, classes, ARIA…* (stap 2 en 7) |
| Soort wisselen | de zin: *as a [message / block / part of the line]*; Properties › *As*. Naar inline: de feedback verhuist naar het eind van de dichtstbijzijnde alinea. |

## Feedback per keuze (spec-brief "Feedback per keuze")

| Spec | Waar |
|---|---|
| `qti-feedback-inline` in `qti-simple-choice` | *A line in every answer*: één handeling maakt in elk antwoord een regel; `Enter` gaat naar het volgende antwoord. In *Author* staat er "if chosen" voor. |
| Koppeling keuze ↔ feedback (ADR 0014) | `FEEDBACK_<rid> := R`: de outcome bevat het gekozen antwoord, de feedback in de keuze heeft de identifier van die keuze. Geen regel per keuze, geen botsing tussen vragen met dezelfde keuzenamen. |
| `qti-simple-associable-choice` | zelfde vorm; niet in het prototype |

## Adaptieve items (spec-brief "Adaptieve items")

| Spec | Waar |
|---|---|
| `adaptive` | Properties van het item › *Adaptive*; *Insert feedback › Hint button with a hint* zet het in één stap aan en zegt het (zoals 3c) |
| Hint (`qti-end-attempt-interaction`, `count-attempt="false"`) | de knop in de tekst met zijn hintblok; meer feedback "na een hint" via *Insert feedback* terwijl je op de hint staat |
| Outcomes blijven staan | de hint blijft zichtbaar; feedback over antwoorden komt pas bij inleveren (zie de tabel hierboven). *Try it* laat het per poging zien. |
| `completionStatus` (ADAPT-01) | in de standaardvorm altijd geschreven; adaptief zonder hintknop: waarschuwing in Problems |
| Wat de standaardlaag kan | alleen hintknoppen. Properties van het item zegt wat eigen regels vraagt: een vervolgvraag na een fout antwoord, feedback die van het aantal pogingen afhangt. |
| Interacties in feedback (SHOW-02) | alleen in een adaptief item; Properties › *As* zegt het bij een blok. Het invoegen zelf is het vlak (ADR 0019). |
| Niet bij *simultaneous* | stap 8 |

## Samenhang met scoring (brief punt 3)

| Wat | Waar |
|---|---|
| Template + eerste feedback (ADR 0014) | de melding bij het invoegen: "The item used the template match_correct; because it now has feedback, the editor wrote the same rules out. The score does not change." `Ctrl+Z` geeft de template terug. |
| Feedbackregels in de werkmap | Scoring › Rules: groepen *Scoring* · *Feedback* (kept by the editor) · *Hints and finishing*; alleen-lezen in de standaardvorm |
| Eigen regels + feedback in gewone taal | de editor zet de ontbrekende regel **aan het eind van de eigen regels** en zegt dat ("it is yours now") |
| Eigen regels + eigen moment | *Add a feedback rule…*: naam, plaats (in een bestaande If of aan het eind), en desgewenst meteen een blok op het vel |
| Een regel zonder feedback | Rules: "no feedback uses this mark yet" |
| Feedback verwijderen | standaard: de regel verdwijnt mee; eigen regels: de regel blijft, en dat wordt gezegd |
| Hintknop bij eigen regels | geweigerd met de reden (ADAPT-01 is dan werk van de auteur) |

## Voorbeeldweergave en toegankelijkheid (brief punt 4 en 6)

| Wat | Waar |
|---|---|
| Welke feedback bij welk antwoord | de situatiebalk (getal per situatie); het vel in die situatie; Dock › Feedback › *Seen in* |
| Zelf een situatie maken | *New situation…*: "the student for whom [the score] is [less than] [1]"; er komt niets in het bestand tot er feedback in staat |
| Eigen regels | voor een eigen moment kan de editor geen antwoorden verzinnen: de banner verwijst naar Try it |
| Pogingen | *Try it*: invullen, *Hand in* of de hintknop; de statusregel zegt poging, score en of het item af is |
| Live region voor de kandidaat | in Try it wordt verschenen feedback aangekondigd via de ene `role=status`; een message krijgt de focus niet afgepakt. Voor de player: de feedbackcontainer als live region (stap 11). |
| Lijst voor de auteur | Dock › Feedback, met springen; `F8` langs de problemen |
| `show-feedback` van de toets (valkuil 5) | Properties van het item › *Shown in a test?* |

## Regels: voorkomen of tonen

| Regel | Voorkomen | In Problems |
|---|---|---|
| SHOW-01 | de editor maakt de outcome en de waarde; niemand typt ze | fout als de vraag van een feedback weg is |
| SHOW-02 | interacties in feedback alleen aangeboden in een adaptief item | — |
| FB-01 | — | waarschuwing met de reden |
| ADAPT-01 | de standaardvorm schrijft `completionStatus` | waarschuwing bij adaptief zonder afronding |
| AUTH-08 (lege feedback) | — | waarschuwing; `F8` gaat naar de tekst |
| RP-02 | de regels komen uit de editor | — |
| DECL-01 | een naam voor een eigen moment die al bestaat wordt geweigerd | — |
| Geen feedback in een prompt; geen blok in inline | het vlak biedt het niet aan | — |
