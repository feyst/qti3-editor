# Walkthrough toetsflow als docent (ontwerper-a, 2026-12-19)

Basis: 87bca3a plus de patches van ontwerper-a (test-preview-finish, walkthrough-toets,
finish-test-confirm en feedback-row-profile). Webbuild in Chromium, 1440×900. De schermafbeeldingen zijn van die stand. Daarom tonen 45, 55 en 68 de punten 14, 17 en 15 al opgelost. Op 87bca3a ontbreekt *Student needs* in de toets-preview, omdat de patch test-student-needs daar niet in zit; punt 15 is daarom in de item-preview vastgelegd (68).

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
| 1 | B | **Ctrl+S bewaart alleen de tab die open is.** Toch verdwijnt de stip "Unsaved changes" van alle tabs. In het bewaarde pakket waren drie van de vijf vragen leeg: geen titel en geen vraag. *Add items…* toont ze daarna als "Untitled item". De docent denkt dat alles bewaard is en verliest werk. | 26-save-all: geen stip meer. Inhoud van de zip direct daarna: `qe-item-2.xml`, `-3` en `-4` zonder `title` en zonder interactie. Pas na Ctrl+S per tab klopt het (27, 31). | frontend-overig (opslaan van pakket en tabs) | open; de lead verdeelt |
| 2 | H | **Geen nieuw pakket vanaf Start.** De tegel *Empty package* zegt "Not built yet". De docent moet eerst een vraag maken en die opslaan; pas dan ontstaat het pakket. | tab Start | model-pakket / ontwerper-b | open; de lead verdeelt |
| 3 | H | **De kop van het pakketpaneel zegt "Untitled item"** in plaats van de naam van het pakket ("Space test"), zolang het pakket nieuw is. Na opnieuw openen staat de naam er wel. | 13 en verder | frontend-overig | open; de lead verdeelt |
| 4 | H | **Tabs krijgen de stip voor niet-bewaard zonder dat er iets veranderd is.** Dat gebeurt bij alle vraagtabs zodra er een toets bijkomt (29). Na opnieuw openen gebeurt het al bij alleen openen, ook bij de *Packing list* die vanzelf opengaat (66, 67). | 29, 66, 67 | frontend-overig | open; de lead verdeelt |
| 5 | H | **Foutmeldingen in QTI-taal direct na het invoegen.** Voorbeeld: 'The template "match_correct" needs a correct answer on RESPONSE.' Daaronder staat "in response processing", "in simple choice" of "in outcome declaration". De docent heeft nog niets fout gedaan; hij is nog aan het invullen. | 15, 23 | model-validatie (teksten); frontend-editor (wanneer de melding komt) | open; de lead verdeelt |
| 6 | H | **De sprongdialoog kent geen "de score van deze vraag".** *If* biedt alleen de score van een sectie, plus SCORE en MAXSCORE (QTI-namen). De voor de hand liggende regel "als deze vraag fout is" moet via "the score of Section A". Bovendien staat er "Section Section B" (dubbel). | 38, 39 | eigenaar van de toetstab (frontend-properties) | open; de lead verdeelt |
| 7 | H | **Export for delivery vraagt niet waarheen.** Er komt geen dialoog; het pakket wordt over het werkbestand geschreven (`/Documents/Space test.zip`). De melding "Wrote Space quiz for delivery." zegt niet waar het staat. | 61, 62 | frontend-overig | open; de lead verdeelt |
| 8 | H | **Koppelvraag, Properties: rijen getallenvakjes zonder kop.** Er staat "left option 1 · 1 · 0 · (leeg)": de docent ziet niet dat het om minimaal en maximaal gaat. | 23 | frontend-properties | open; de lead verdeelt |
| 9 | K | **Een sprong maakt een variabele `SCORE_section-1`.** Die staat letterlijk in de regelzin ("SCORE_section-1 = 0") en in de uitkomsten van de preview. Beter is "score of Section A". | 56 | model (naam), frontend-properties (weergave) | open; de lead verdeelt |
| 10 | K | **Identifiers in beeld:** "part-1", "item-1" (in de outline en op Test score), "test-1" met de regel-id "(TEST-04)" in de hint, en "Text of Feedback FB_1" terwijl de titel "Good start" is. | 29, 35, 45 | frontend-properties | open; de lead verdeelt |
| 11 | K | **De pakketboom houdt "New test" vast** nadat de toets "Space quiz" heet, tot hij bewaard is. | 35, 39 | frontend-overig | open; de lead verdeelt |
| 12 | K | **Bestandsnamen qe-item.xml, qe-item-2.xml, …** en een manifest met identifier `PKG-qe-item`. *Add items…* toont die bestandsnamen. | 31, 62 | model-pakket | open; de lead verdeelt |
| 13 | K | **New in this package maakt meteen een lege vraag** met een rode fout "There is nothing to show yet". Er wordt niet gevraagd wat voor vraag. | 14 | frontend-editor | open; de lead verdeelt |
| 14 | K | **Afgekapte keuzelijsten op Test score › Feedback** ("The te", "After each ansı"). | 45 | frontend-properties | opgelost: `ontwerper-a-feedback-row-profile.patch` |
| 15 | K | **Student needs, Profile:** de radioknoppen lopen in een smal paneel door elkaar. Dat geldt voor de item-preview en de toets-preview, omdat het dezelfde component is. | 68 | toegankelijkheid / frontend-properties | opgelost: `ontwerper-a-feedback-row-profile.patch` |
| 16 | K | **Feedback na een antwoord: "This player does not show it".** Citolab stopt zijn outcome processing bij `qti-outcome-maximum` (issue 12 in citolab-issues.md), dus FEEDBACK krijgt daar nooit een waarde. Het verschil is echt, en de preview laat het zien. | 57 | Citolab (issue 12); niets te doen | niets te doen (Citolab issue 12) |
| 17 | K | ***Next question* op de laatste vraag beëindigt de toets** zonder dat te zeggen. | 55 | ontwerper-a (toets-preview) | opgelost: `ontwerper-a-finish-test-confirm.patch` |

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
