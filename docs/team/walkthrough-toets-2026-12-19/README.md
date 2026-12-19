# Walkthrough toetsflow als docent (ontwerper-a, 2026-12-19)

Regressierun op main 11c2263 (B2, 2026-12-19), met hetzelfde doorloopscript. Webbuild in Chromium, 1440×900.
De schermafbeeldingen zijn van die stand. Patches die geleverd zijn maar niet op main staan, zijn hier niet meegenomen; hun punten krijgen pas "opgelost" als ze op main in de app werken.

Nieuw sinds 844930b (K, frontend-properties): tijdens de toets-preview staan boven *Preview settings* de tabs Selection, Test en Accessibility van Properties (56); op 11c2263 nog zo.

De docent maakt een nieuw pakket met vijf vragen:
- meerkeuze: Closest planet;
- kort antwoord: Capital of France;
- lang antwoord: Why Mars is red;
- volgorde: Planets in order;
- koppelen: Planets and moons.

Daarna maakt hij de toets *Space quiz*:
- **Section A** heeft drie vragen, met een sprong na Closest planet naar Section B.
- **Section B** kiest 3 van 2 vragen, waarbij een vraag vaker gekozen mag worden.
- **Feedback** *Good start* verschijnt na elk antwoord, vanaf 1 punt.

Dan volgen Preview (twee rondes), Save, Export for delivery en het pakket opnieuw openen.

De schermafbeeldingen zijn genummerd naar de stap in de doorloop. Alleen de bruikbare zijn bewaard. Het script staat buiten de repo
(`/home/mark/qti3-work/ontwerper-a/walk/zz-walkthrough.spec.ts`).

Ernst: **B** blokkeert, **H** hinderlijk, **K** klein. De eigenaar is een voorstel; de lead verdeelt.

Dit is een levend overzicht: ontwerper-a houdt de kolom Status bij tot alle punten af zijn.

## Wat een docent hindert

| # | Ernst | Wat | Waar (schermafbeelding) | Eigenaar | Status |
|---|---|---|---|---|---|
| 1 | B | **Ctrl+S bewaart alleen de tab die open is.** Toch verdwijnt de stip "Unsaved changes" van alle tabs. In het bewaarde pakket waren drie van de vijf vragen leeg: geen titel en geen vraag. *Add items…* toont ze daarna als "Untitled item". De docent denkt dat alles bewaard is en verliest werk. | 26-save-all: geen stip meer. Inhoud van de zip direct daarna: `qe-item-2.xml`, `-3` en `-4` zonder `title` en zonder interactie. Pas na Ctrl+S per tab klopt het (27, 31). | frontend-overig (opslaan van pakket en tabs) | opgelost op 11c2263 (B2): na Ctrl+S staan alle vijf vragen met titel en interactie in de zip, en geen tab houdt ten onrechte een punt (26) |
| 2 | H | **Geen nieuw pakket vanaf Start.** De tegel *Empty package* zegt "Not built yet". De docent moet eerst een vraag maken en die opslaan; pas dan ontstaat het pakket. | tab Start | model-pakket / ontwerper-b | opgelost op c84f3e9 (frontend-overig, K1): de tegel *Empty package* werkt |
| 3 | H | **De kop van het pakketpaneel zegt "Untitled item"** in plaats van de naam van het pakket ("Space test"), zolang het pakket nieuw is. Na opnieuw openen staat de naam er wel. | 13 en verder | frontend-overig | opgelost op 11c2263: het paneel heet naar het pakket ("Space test", 26, 29) |
| 4 | H | **Tabs krijgen de stip voor niet-bewaard zonder dat er iets veranderd is.** Dat gebeurt bij alle vraagtabs zodra er een toets bijkomt (29). Na opnieuw openen gebeurt het al bij alleen openen, ook bij de *Packing list* die vanzelf opengaat (66, 67). | 29, 66, 67 | frontend-overig | opgelost op 11c2263: na het maken van de toets heeft alleen de nieuwe toets een punt (29) |
| 5 | H | **Foutmeldingen in QTI-taal direct na het invoegen.** Voorbeeld: 'The template "match_correct" needs a correct answer on RESPONSE.' Daaronder staat "in response processing", "in simple choice" of "in outcome declaration". De docent heeft nog niets fout gedaan; hij is nog aan het invullen. | 15, 23 | model-validatie (teksten); frontend-editor (wanneer de melding komt) | deels opgelost op c84f3e9. De melding is nu gewone taal ("The scoring \"right or wrong\" needs a correct answer", "in scoring rules"). Maar direct na het invoegen staat ze er nog als *Error* en de statusbalk zegt "1 error", niet als To do (15) |
| 6 | H | **De sprongdialoog kent geen "de score van deze vraag".** *If* biedt alleen de score van een sectie, plus SCORE en MAXSCORE (QTI-namen). De voor de hand liggende regel "als deze vraag fout is" moet via "the score of Section A". Bovendien staat er "Section Section B" (dubbel). | 38, 39 | eigenaar van de toetstab (frontend-properties) | opgelost op c84f3e9: "Section B", en *If* biedt "the score of Closest planet"; SCORE/MAXSCORE zijn weg (39) |
| 7 | H | **Export for delivery vraagt niet waarheen.** Er komt geen dialoog; het pakket wordt over het werkbestand geschreven (`/Documents/Space test.zip`). De melding "Wrote Space quiz for delivery." zegt niet waar het staat. | 61, 62 | frontend-overig | opgelost (sinds 844930b): Export for delivery schrijft een nieuw bestand en laat het werkpakket staan (62) |
| 8 | H | **Koppelvraag, Properties: rijen getallenvakjes zonder kop.** Er staat "left option 1 · 1 · 0 · (leeg)": de docent ziet niet dat het om minimaal en maximaal gaat. | 23 | frontend-properties | frontend-properties: geleverd (`frontend-properties-walkthrough-8-10.patch`), nog niet op c84f3e9. Nu deels: De rijen in Properties hebben namen (Earth, Moon), de kolommen van het puntenrooster nog geen kop (26) |
| 9 | K | **Een sprong maakt een variabele `SCORE_section-1`.** Die staat letterlijk in de regelzin ("SCORE_section-1 = 0") en in de uitkomsten van de preview. Beter is "score of Section A". | 56 | model (naam), frontend-properties (weergave) | opgelost op c84f3e9: de uitkomsten heten "Score of Section A", "Score" en "Maximum points" (56) |
| 10 | K | **Identifiers in beeld:** "part-1", "item-1" (in de outline en op Test score), "test-1" met de regel-id "(TEST-04)" in de hint, en "Text of Feedback FB_1" terwijl de titel "Good start" is. | 29, 35, 45 | frontend-properties | frontend-properties: geleverd (`frontend-properties-walkthrough-8-10.patch`), nog niet op c84f3e9. Nu deels: Identifier en "(TEST-06)" zijn weg. "item-1" staat nu als code naast de titel op Test score (62) en in een eigen kolom van de outline, waar het in tweeën breekt ("item- / 1", 38); een identifier mag nooit afbreken (lead) |
| 11 | K | **De pakketboom houdt "New test" vast** nadat de toets "Space quiz" heet, tot hij bewaard is. | 35, 39 | frontend-overig | opgelost op 11c2263: de boom volgt de titel van de toets ("Space quiz", 38) |
| 12 | K | **Bestandsnamen qe-item.xml, qe-item-2.xml, …** en een manifest met identifier `PKG-qe-item`. *Add items…* toont die bestandsnamen. | 31, 62 | model-pakket | ontwerper-b: geleverd, wacht op rebase; nog niet nagelopen |
| 13 | K | **New in this package maakt meteen een lege vraag** met een rode fout "There is nothing to show yet". Er wordt niet gevraagd wat voor vraag. | 14 | frontend-editor | ontwerper-b: geleverd, wacht op rebase; nog niet nagelopen |
| 14 | K | **Afgekapte keuzelijsten op Test score › Feedback** ("The te", "After each ansı"). | 45 | frontend-properties | opgelost (62) |
| 15 | K | **Student needs, Profile:** de radioknoppen lopen in een smal paneel door elkaar. Dat geldt voor de item-preview en de toets-preview, omdat het dezelfde component is. | 68 | toegankelijkheid / frontend-properties | opgelost (56: ook in de toets-preview) |
| 16 | K | **Feedback na een antwoord: "This player does not show it".** Citolab stopt zijn outcome processing bij `qti-outcome-maximum` (issue 12 in citolab-issues.md), dus FEEDBACK krijgt daar nooit een waarde. Het verschil is echt, en de preview laat het zien. | 57 | Citolab (issue 12); niets te doen | niets te doen (Citolab issue 12; ook in 10.0.0-next.97 niet opgelost). De preview meldt het netjes (56) |
| 17 | K | ***Next question* op de laatste vraag beëindigt de toets** zonder dat te zeggen. | 55 | ontwerper-a (toets-preview) | opgelost (55) |

## Gerepareerd in de toets-preview (eigen code)

| Was | Nu |
|---|---|
| Kaartje *Players can differ* met identifiers (56, 57 tonen de nieuwe tekst): '"item-4" is drawn more than once; … "item-4-2"' | '“Planets in order” is asked more than once. The player keeps time 2 as a question of its own.' Hetzelfde geldt voor een opgeloste sectie. |
| FEEDBACK aan het eind: "(empty)" tegen leeg, met *Players can differ* | Geen waarde aan beide kanten telt als gelijk |
| "The player stopped: e.calculate is not a function" | "Citolab stopped while working out the outcomes (…). Its column shows what it had by then." |
| Lang antwoord (scored by a person, 19): "0 of 1 points" | "handed in; a person gives the points later", zonder vergelijking |
| *Preview settings* plakte tegen de rand van het paneel | Dezelfde inspringing als de secties van Properties |
| *Submit* stond lager dan de andere knoppen | De knoppen staan op één lijn |
| "Try the test" en "F5 tries the test" op Test score, in de hint van de outline en bij een adaptieve sectie | "the preview" en "F5 previews the test" |

Niet als probleem opgenomen: in de webbuild heeft *Start again* geen sneltoets. Dat is bewust, want
de browser houdt Shift+F5 (keymap, `NONE`).
