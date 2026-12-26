# Walkthrough toetsflow als docent (ontwerper-a, 2026-12-19)

Regressierun op main b469f4d (batch 25, 2026-12-22), met hetzelfde doorloopscript. Webbuild in Chromium, 1440×900.
De schermafbeeldingen zijn van die stand; hun nummers zijn opnieuw toegekend. Nummers in de kolom Status wijzen naar deze set (uitsneden als WebP, alleen wat een punt bewijst); nummers in de kolom Waar komen uit de eerste run en staan er niet meer allemaal bij.
Sinds b469f4d vraagt *New in this package* de soort vraag. Het script maakt de vier vragen daarom via dat menu en typt de vraag in de regel waar de cursor dan staat. Patches die geleverd zijn maar niet op main staan, zijn hier niet meegenomen; hun punten krijgen pas "opgelost" als ze op main in de app werken.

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

Stand 26-12-2026 (ontwerper-a, main 387cc969): de open punten in de kolom Status zijn opnieuw nagelopen in de webbuild; de oude doorloopscripts bestaan niet meer. Punten die al als opgelost stonden, zijn niet opnieuw nagelopen.

## Wat een docent hindert

Nagelopen op b03eb093 (2026-12-26, frontend-properties), webbuild in Chromium, met eigen
tijdelijke Playwright-scripts (niet in de repo; de scripts van ontwerper-a bestaan niet meer). De
schermafbeeldingen zijn van b469f4d.

| # | Ernst | Wat | Waar (schermafbeelding) | Eigenaar | Status |
|---|---|---|---|---|---|
| 1 | B | **Ctrl+S bewaart alleen de tab die open is.** Toch verdwijnt de stip "Unsaved changes" van alle tabs. In het bewaarde pakket waren drie van de vijf vragen leeg: geen titel en geen vraag. *Add items…* toont ze daarna als "Untitled item". De docent denkt dat alles bewaard is en verliest werk. | 26-save-all: geen stip meer. Inhoud van de zip direct daarna: `qe-item-2.xml`, `-3` en `-4` zonder `title` en zonder interactie. Pas na Ctrl+S per tab klopt het (27, 31). | frontend-overig (opslaan van pakket en tabs) | opgelost (b03eb093): één Ctrl+S bewaart alle vijf vragen (`package-five-questions.spec`) |
| 2 | H | **Geen nieuw pakket vanaf Start.** De tegel *Empty package* zegt "Not built yet". De docent moet eerst een vraag maken en die opslaan; pas dan ontstaat het pakket. | tab Start | model-pakket / ontwerper-b | opgelost (b03eb093): de tegel *Empty package* werkt |
| 3 | H | **De kop van het pakketpaneel zegt "Untitled item"** in plaats van de naam van het pakket ("Space test"), zolang het pakket nieuw is. Na opnieuw openen staat de naam er wel. | 13 en verder | frontend-overig | opgelost (b03eb093): het paneel heet naar het pakket (`package-five-questions.spec`) |
| 4 | H | **Tabs krijgen de stip voor niet-bewaard zonder dat er iets veranderd is.** Dat gebeurt bij alle vraagtabs zodra er een toets bijkomt (29). Na opnieuw openen gebeurt het al bij alleen openen, ook bij de *Packing list* die vanzelf opengaat (66, 67). | 29, 66, 67 | frontend-overig | opgelost (b03eb093): alleen de nieuwe toets heeft een punt; na openen geen (`package-five-questions.spec`) |
| 5 | H | **Foutmeldingen in QTI-taal direct na het invoegen.** Voorbeeld: 'The template "match_correct" needs a correct answer on RESPONSE.' Daaronder staat "in response processing", "in simple choice" of "in outcome declaration". De docent heeft nog niets fout gedaan; hij is nog aan het invullen. | 15, 23 | model-validatie (teksten); frontend-editor (wanneer de melding komt) | opgelost (b03eb093): een nieuwe vraag toont alleen *To do* |
| 6 | H | **De sprongdialoog kent geen "de score van deze vraag".** *If* biedt alleen de score van een sectie, plus SCORE en MAXSCORE (QTI-namen). De voor de hand liggende regel "als deze vraag fout is" moet via "the score of Section A". Bovendien staat er "Section Section B" (dubbel). | 38, 39 | eigenaar van de toetstab (frontend-properties) | opgelost (b03eb093): de regel leest "If the score of Section A is less than 2, …" (`test-outline.spec`) |
| 7 | H | **Export for delivery vraagt niet waarheen.** Er komt geen dialoog; het pakket wordt over het werkbestand geschreven (`/Documents/Space test.zip`). De melding "Wrote Space quiz for delivery." zegt niet waar het staat. | 61, 62 | frontend-overig | opgelost (b03eb093): Export for delivery vraagt een plek, meldt "Wrote out.zip for delivery to /Documents/out.zip. Your working package was not changed." |
| 8 | H | **Koppelvraag, Properties: rijen getallenvakjes zonder kop.** Er staat "left option 1 · 1 · 0 · (leeg)": de docent ziet niet dat het om minimaal en maximaal gaat. | 23 | frontend-properties | opgelost (b03eb093): rijen met de namen van de opties en kolomkoppen |
| 9 | K | **Een sprong maakt een variabele `SCORE_section-1`.** Die staat letterlijk in de regelzin ("SCORE_section-1 = 0") en in de uitkomsten van de preview. Beter is "score of Section A". | 56 | model (naam), frontend-properties (weergave) | opgelost (b03eb093): "score of Section A" (`test-outline.spec`) |
| 10 | K | **Identifiers in beeld:** "part-1", "item-1" (in de outline en op Test score), "test-1" met de regel-id "(TEST-04)" in de hint, en "Text of Feedback FB_1" terwijl de titel "Good start" is. | 29, 35, 45 | frontend-properties (rest) | opgelost (b03eb093): *For* biedt "The test" en "Part 1"; QTI-namen alleen met *QTI names* aan. Nieuw gevonden en gerepareerd: de lijst van *Fix these before exporting* zei "section section-B" en "test test-1"; nu "In: section “Section B”" |
| 11 | K | **De pakketboom houdt "New test" vast** nadat de toets "Space quiz" heet, tot hij bewaard is. | 35, 39 | frontend-overig | opgelost (b03eb093): de boom volgt de titel (`package-five-questions.spec`) |
| 12 | K | **Bestandsnamen qe-item.xml, qe-item-2.xml, …** en een manifest met identifier `PKG-qe-item`. *Add items…* toont die bestandsnamen. | 31, 62 | ontwerper-b | opgelost (nagelopen op 387cc969, 26-12): de eerste vraag heet `question.xml`, het manifest naar de titel |
| 13 | K | **New in this package maakt meteen een lege vraag** met een rode fout "There is nothing to show yet". Er wordt niet gevraagd wat voor vraag. | 14 | frontend-editor | opgelost (b03eb093): *New in this package* vraagt de soort vraag |
| 14 | K | **Afgekapte keuzelijsten op Test score › Feedback** ("The te", "After each ansı"). | 45 | frontend-properties | opgelost (b03eb093): de keuzelijsten tonen hun hele waarde (zie ook punt 20) |
| 15 | K | **Student needs, Profile:** de radioknoppen lopen in een smal paneel door elkaar. Dat geldt voor de item-preview en de toets-preview, omdat het dezelfde component is. | 68 | toegankelijkheid / frontend-properties | opgelost (b03eb093): *Student needs* is een keuzelijst met *Choose need by need* |
| 16 | K | **Feedback na een antwoord: "This player does not show it".** Citolab stopt zijn outcome processing bij `qti-outcome-maximum` (issue 12 in citolab-issues.md), dus FEEDBACK krijgt daar nooit een waarde. Het verschil is echt, en de preview laat het zien. | 57 | Citolab (issue 12); niets te doen | niets te doen (gedrag van Citolab); niet opnieuw nagelopen |
| 17 | K | ***Next question* op de laatste vraag beëindigt de toets** zonder dat te zeggen. | 55 | ontwerper-a (toets-preview) | opgelost (b03eb093): de knop heet op de laatste vraag *Finish test* en vraagt eerst bevestiging (code `TestPreview.tsx` gelezen, `test-preview.spec` slaagt) |
| 18 | B | **Een vraag uit *New in this package* is na een andere titel niet meer te exporteren.** De vraag krijgt bij het maken de titel van de soort ("Put in order 1"). De docent geeft hem in Properties een eigen titel ("Planets in order") en bewaart. Na nog een Ctrl+S op die tab staat er een *Error* in de kantlijn: 'The metadata title "Put in order 1" differs from the title of the document ("Planets in order").' De herstelknop zet de oude naam terug ("Use the title from the metadata"), het tegendeel van wat de docent wil. *Export for delivery* weigert daarna met drie zulke fouten, terwijl de statusbalk op de toetstab "No problems" zegt. Bij de vijfde vraag (de tab die openstond bij de eerste Ctrl+S) gebeurt het niet. "metadata title" is bovendien geen docenttaal. | 31, 65, 68 | model-validatie | opgelost (b03eb093): na een nieuwe titel en Ctrl+S geen fout en niets in de exportlijst over metadata |
| 19 | H | **Een nieuwe toets begint met een *Error*.** Direct na *New test* staat "Error: A section needs at least one item, section or section reference." in de kantlijn en "1 error" in de statusbalk. De docent heeft nog niets gedaan; dit is hetzelfde als punt 5, maar dan voor de toets. Als *To do* past het. | 33 | frontend-properties | opgelost (b03eb093): een nieuwe toets toont *To do* "Add a question to this section.", geen Error |
| 20 | H | **Test score › Feedback op 1280 px: de kolom *From (points)* was één letter breed** en het invulvak voor de drempel bijna weg. | nieuw op b03eb093 | frontend-properties | gerepareerd op b03eb093: de woorden blijven heel, het vak houdt 5rem (`feedback-add.spec`) |

## Gerepareerd in de toets-preview (eigen code)

| Was | Nu |
|---|---|
| Kaartje *Players can differ* met identifiers (60 toont de nieuwe tekst): '"item-4" is drawn more than once; … "item-4-2"' | '“Planets in order” is asked more than once. The player keeps time 2 as a question of its own.' Hetzelfde geldt voor een opgeloste sectie. |
| FEEDBACK aan het eind: "(empty)" tegen leeg, met *Players can differ* | Geen waarde aan beide kanten telt als gelijk |
| "The player stopped: e.calculate is not a function" | "Citolab stopped while working out the outcomes (…). Its column shows what it had by then." |
| Lang antwoord (scored by a person, 19): "0 of 1 points" | "handed in; a person gives the points later", zonder vergelijking |
| *Preview settings* plakte tegen de rand van het paneel | Dezelfde inspringing als de secties van Properties |
| *Submit* stond lager dan de andere knoppen | De knoppen staan op één lijn |
| "Try the test" en "F5 tries the test" op Test score, in de hint van de outline en bij een adaptieve sectie | "the preview" en "F5 previews the test" |

Niet als probleem opgenomen: in de webbuild heeft *Start again* geen sneltoets. Dat is bewust, want
de browser houdt Shift+F5 (keymap, `NONE`).
