# Walkthrough zoeken en vervangen als docent (ontwerper-a, 2026-12-22)

Basis: main b469f4d met de vier patches van ontwerper-c, in deze volgorde:
1. `typed-notes-in-try-it`
2. `frames-close-and-preview-settings`
3. `find-replace-page`
4. `find-replace-package`

Alle vier zijn `.b469f4d.patch` en passen zonder fouten. Webbuild in Chromium, 1440×900. Script:
`/home/mark/qti3-work/ontwerper-a/walk/zz-find-walk.spec.ts` (niet in de repo).

Het pakket *Mars* heeft drie vragen en één gedeelde tekst:
- *The red planet*: meerkeuze, het juiste antwoord is "Mars", met pop-upfeedback;
- *The colour of Mars*: een plaatje met beschrijving, "colour" twee keer en "Colour" één keer, en een kort antwoord "red";
- *Two moons*: een tabel met "Mars" en een kort antwoord met als juist antwoord "Mars";
- *About Mars*: de gedeelde tekst.

`mars.png` zit bewust niet in het pakket. De fout die daarbij hoort, telt niet mee.

Stand 26-12-2026 (ontwerper-a, main 387cc969): de open punten in de kolom Status zijn opnieuw nagelopen in de webbuild; de oude doorloopscripts bestaan niet meer. Punten die al als opgelost stonden, zijn niet opnieuw nagelopen.

## Wat de docent doet

1. Het menu Edit openen.
2. **Ctrl+F** in *The colour of Mars* en "colour" zoeken. Daarna F3, Shift+Enter, Ctrl+Shift+G, Match case, Whole words only, een zoekwoord zonder resultaat en een woord uit de beschrijving van het plaatje.
3. Tab door de zoekbalk en Esc.
4. **Ctrl+Shift+H** (web). "colour" door "color" vervangen: eerst één keer Replace, daarna Replace all. Dan Ctrl+Z, Ctrl+Z en Ctrl+Y.
5. "red" vervangen, terwijl "red" ook het juiste antwoord is.
6. **Alt+Shift+F** en "Mars" zoeken in het hele pakket. F3 door de resultaten, en de lijst *Found in the package* met het toetsenbord.
7. Replace all door "Mars (the red planet)", bevestigen, het pakket opslaan en Ctrl+Z.

Ernst: **B** blokkeert, **H** hinderlijk, **K** klein. De eigenaar is een voorstel; de lead verdeelt.

## Wat goed werkt

- Het menu Edit heeft wat een Word-gebruiker zoekt, met de sneltoetsen erbij (01):
  - Find… Ctrl+F;
  - Find next F3;
  - Find previous;
  - Replace…;
  - Find in the whole package… Alt+Shift+F.
- Ctrl+F zet de focus in het zoekveld. Het zoekt terwijl de docent typt en zegt kort waar het resultaat staat: "1 of 3. Text.", of "1 of 1. Description of the picture, in Properties." (02, 03). Dat staat ook in een status-region, zodat een schermlezer het hoort.
- F3 en Enter gaan naar het volgende resultaat, Shift+Enter en Ctrl+Shift+G naar het vorige. De focus blijft in het veld. Rondgaan wordt gezegd: "Back at the first result.", "On to the last result."
- Replace vervangt één resultaat en gaat door: "Replaced. 1 of 2. Text."
- Een juist antwoord wordt wel gevonden, maar niet vervangen, en dat wordt gezegd: "1 replaced. Ctrl+Z restores it. 1 not replaced: a correct answer stays as it is."
- In het hele pakket staan de resultaten onder de boom. Per document is er een kop met het aantal, en elk resultaat zegt waar het staat: Title, Text, Answer, Pop-up feedback, Table, Correct answer (07).
- Replace all in het pakket vraagt eerst om bevestiging (09):
  - een vinkje per document;
  - "1 correct answer is found too. It stays as it is.";
  - "One Ctrl+Z restores all of it.";
  - Cancel heeft de focus;
  - de knop zegt "Replace 10 in 4 documents".
- Eén Ctrl+Z maakt het hele pakket weer zoals het was ("Undone: Replace all."), ook na opslaan.
- Bij Replace all in één vraag maakt één Ctrl+Z alles terug, en het volgende Ctrl+Z de losse Replace daarvoor.

## Wat een docent hindert

| # | Ernst | Wat | Waar (schermafbeelding) | Eigenaar | Status |
|---|---|---|---|---|---|
| 1 | B | **Replace all in het pakket doet niets zolang de gedeelde tekst open staat, en dat is niet te zien.** F3 door de resultaten opent elk document in een tab, ook de gedeelde tekst *About Mars*. Daarna vervangt Replace all, na de bevestiging, niets. Er is één melding, en die gaat alleen naar de status-region: "About Mars is open in a tab that cannot take this change. Close the tab first, or change it there." Onder de zoekbalk staat niets (10). Een vraag die met wijzigingen open staat, neemt de wijziging wel. Na het sluiten van de tab lukt het: "10 replaced in 4 documents." (11). De docent ziet dus niets gebeuren, terwijl de app zelf die tab heeft geopend. Voorstel: een open gedeelde tekst neemt de wijziging mee, net als een vraag; of toon de melding zichtbaar onder de balk, met een knop "Close About Mars and replace". | 10, 11 | ontwerper-c | opgelost (nagelopen op 387cc969, 26-12) |
| 2 | B | **Een vervangen titel geeft daarna een fout die de export tegenhoudt.** Replace all vervangt ook de titels, en dat is terecht ("The colour of Mars (the red planet)"). De titel in de pakketlijst blijft echter de oude. Na opslaan staat er een *Error* in Not right yet: 'The metadata title "The colour of Mars" differs from the title of the document ("The colour of Mars (the red planet)").' Dat is dezelfde oorzaak als punt 18 van de toetsdoorloop (`walkthrough-toets-2026-12-19`). | 12 | model-validatie (met toets 18), ontwerper-c | opgelost (nagelopen op 387cc969, 26-12): de titel in de lijst verandert mee |
| 3 | H | **Na Replace all in één vraag is de focus weg.** De knop Replace all wordt uitgeschakeld zodra er niets meer te vinden is, en de focus valt dan naar `body`. Een toetsenbordgebruiker moet opnieuw beginnen. Een schermlezer hoort daarna bij Ctrl+Z alleen "Undone", niet "Undone: Replace all." Voorstel: de focus naar het zoekveld zetten. | 05 | ontwerper-c | opgelost (nagelopen op 387cc969, 26-12) |
| 4 | K | **"Colour" wordt "color".** Bij Match case uit vervangt Replace all "Colour" door "color", met een kleine letter. Word houdt een hoofdletter aan het begin van een woord vast ("Colour" → "Color"). | 05 (log `DOC`) | ontwerper-c | opgelost (nagelopen op 387cc969, 26-12): "Colour" wordt "Color" |
| 5 | K | **"No results" in rood na Replace all.** Na een geslaagde Replace all staat "No results" in rood naast het zoekveld, alsof er iets fout ging. Grijs, of "Nothing left to find", past beter. | 05 | ontwerper-c | opgelost (nagelopen op 387cc969, 26-12): "Nothing left to find", niet rood |
| 6 | K | **Het vakje Match case staat over de keuzelijst Look in.** Het vakje valt over het pijltje van de keuzelijst (02, 05, 10). | 02 | ontwerper-c | opgelost (nagelopen op 387cc969, 26-12) |
| 7 | K | **Twee knoppen "Replace" met een andere betekenis.** Rechtsboven klapt "Replace" de regel Replace with open. Naast het veld vervangt "Replace" één resultaat. Een schermlezer hoort twee keer "Replace". Voorstel: de bovenste knop "Show Replace", of "Replace…" zoals in het menu. | 05, 10 | ontwerper-c | opgelost (nagelopen op 387cc969, 26-12): de bovenste knop heet *Hide Replace* |
| 8 | K | **"This question" zoekt niet in de titel, "The whole package" wel.** "colour" geeft in de vraag 3 resultaten, en in het pakket 4 voor dezelfde vraag (de titel "The colour of Mars" telt mee). Dat leest als een fout in de telling. Zoek ook in "This question" in de titel, met de plaats "Title, in Properties". | 02, 07 | ontwerper-c | opgelost (nagelopen op 387cc969, 26-12): de titel telt mee |
| 9 | K | **"Description of the picture, in Properties" wijst niet aan.** Het plaatje wordt geselecteerd, maar Properties toont dan File, Width en Height. Het beschrijvingsveld staat niet in beeld en wordt niet gemarkeerd (03). | 03 | ontwerper-c / frontend-properties | opgelost (nagelopen op 387cc969, 26-12): de focus staat in het beschrijvingsveld |
| 10 | K | **De lijst Found in the package: pijltjes doen niets.** Elk resultaat is een eigen tabstop, en pijl omlaag blijft staan. Bij 11 resultaten zijn dat 11 Tabs. Een lijst met pijltjes en één tabstop (zoals de boom erboven) past beter. | 07 | ontwerper-c | opgelost (nagelopen op 387cc969, 26-12): één tabstop |
| 11 | K | **Na Replace all in het pakket blijven de oude telling en lijst staan.** De balk zegt nog "2 of 11", en de lijst toont nog de oude resultaten, tot de docent opnieuw zoekt. | 11 | ontwerper-c | opgelost (nagelopen op 387cc969, 26-12): na vervangen "Nothing left to find" en een lege lijst |

Niet als probleem opgenomen:
- Ctrl+H is in de webbuild Ctrl+Shift+H, omdat de browser Ctrl+H houdt. Het menu toont dat.
- Esc sluit de balk en zet de focus op het laatst gevonden resultaat. In het voorbeeld was dat het plaatje, want het laatste zoekwoord stond in de beschrijving. Dat is zoals Word, dat de selectie op het resultaat laat staan.

## Schermafbeeldingen

Uitsneden als WebP; alleen wat een punt bewijst.

| Nr | Wat |
|---|---|
| 01 | Het menu Edit |
| 02 | Ctrl+F, "colour": 1 of 3, de markeringen, en Match case over Look in |
| 03 | Een woord uit de beschrijving van het plaatje: Properties toont het veld niet |
| 05 | Na Replace all in één vraag: "No results" in rood, twee knoppen Replace |
| 07 | Found in the package onder de boom |
| 09 | De bevestiging voor het hele pakket |
| 10 | Na bevestigen met *About Mars* open: niets vervangen, geen melding onder de balk |
| 11 | Na het sluiten van de tab: "10 replaced in 4 documents"; de telling zegt nog "2 of 11" |
| 12 | Na opslaan: de fout over de metadatatitel |
