# Samenhangsronde 2026-12-12 · doorloop door ontwerper-a

Drie taken als docent, telkens vanaf een lege app. Eerst doorlopen op main 2f4a402, daarna met dezelfde
stappen opnieuw op main 8b65cc2. Daar kwam alles op dezelfde plek uit, alleen de getrokken waarden
verschilden.

## Werkwijze
- Webbuild, Chromium, venster van 1280×720.
- Alle stappen zijn klikken en toetsen in de app. Een script voerde ze uit; na elke stap keek ik naar een
  schermafdruk en naar de toegankelijkheidsboom.
- Het open- en opslagvenster van het besturingssysteem kan het script niet bedienen. Bij taak c heb ik
  daarom de e2e-build gebruikt en het bestand dat je in dat venster zou kiezen, via de testhaak klaargezet.
  Verder is daar niets aan de app veranderd.
- Elk punt noemt de plek en wat ik verwachtte. Er staan geen oplossingen in.

## a · Meerkeuzevraag met deelpunten en feedback

**Gelukt:**
- vraag met vier antwoorden en twee goede;
- feedback bij goed en bij fout;
- Citolab-preview met de juiste feedback.

**Niet gelukt:** deelpunten.

1. **Deelpunten zijn nergens in te stellen.**
   - Properties › Scoring heeft alleen "Points for a right answer".
   - Op het Points-blad van Scoring staat "Right or wrong" en de zin "Points per answer are set on the question
     itself". Op de vraag is zo'n plek er niet.
   - In Edit rules myself bestaat de functie "Points for the answer". Gebruik ik die, dan wordt de regel een
     concept met de melding "RESPONSE has no "points per answer" table (mapping)".
   - Ik verwachtte bij de vraag (Properties of de Points-tabel) een punt per antwoord, zoals het Points-blad
     belooft.
2. **Foutmelding bij een nieuwe meerkeuzevraag.** Meteen na de Start-tegel Multiple choice staat in de
   kantlijn: Error "The template "match_correct" needs a correct response on RESPONSE.". Ik verwachtte
   eerst een vraag om het goede antwoord te kiezen, in gewone woorden, en niet direct een fout.
3. **Getallen achter de kopjes in Properties.** Bij "How students answer 3", "Correct answer 4", "Answer
   variable and more 1", "Scoring 1" en "Look and classes 0" zag ik niet wat het getal telt. Bij Correct
   answer leek het het aantal antwoorden, niet het aantal goede.
4. **Insert function voegt achter de bestaande formule in.**
   - Rij "SCORE becomes 1", fx, "Points for the answer", OK: de formule werd "1.0POINTS()" en de regel een
     concept met "Unexpected "POINTS"".
   - Ik verwachtte dat de functie de geselecteerde formule vervangt, of op de plek van de cursor komt met
     een scheiding.
5. **Zin en formule van een concept spreken elkaar tegen.** De regel toont nog "SCORE becomes 1", terwijl
   de formule al POINTS(RESPONSE) is. Ik verwachtte dat de zin de nieuwe formule volgt, of zegt dat de oude
   blijft gelden.
6. **Getallen anders geschreven.** Formulekolom "1.0" naast de zin "becomes 1"; bij Try scoring "SCORE
   0.0". Ik verwachtte overal dezelfde schrijfwijze.
7. **Tabnaam "Rulescustom" en "Rulesstandard".** Schermlezers lezen het label en de badge aan elkaar.
   Ik verwachtte "Rules, custom".
8. **Feedback na Edit rules myself doet niets.**
   - Het venster Add feedback zegt: "The feedback is written with a rule that shows it."
   - Met eigen regels komt er geen regel. Onder elke feedback staat dan: "The outcome "FEEDBACK" is never
     given a value, so this feedback is never (or always) shown."
   - Pas na Back to standard › Replace my rules werkte het.
   - Ik verwachtte dat het venster dit vooraf zegt, of dat de regel ook bij eigen regels komt.
9. **Vier ingangen voor feedback.**
   - Insert › Feedback heeft "Add feedback…", "Inline feedback", "Feedback block" en "Feedback after
     answering".
   - Item › "Feedback… later" is uitgeschakeld.
   - Ik twijfelde welke ik moest nemen, en waarom het Item-menu feedback "later" noemt terwijl Insert het al
     kan.
10. **Volgorde van de feedback.** De tweede feedback (bij fout) kwam boven de eerste (bij goed) te staan.
    Ik verwachtte hem eronder, in de volgorde waarin ik ze maakte.
11. **Items in het Item-menu die al bestaan.** "Accessibility… later" en "Item settings… later" zijn
    uitgeschakeld, terwijl Properties de tabs Accessibility en Item heeft. Ik verwachtte dat de
    menu-items daarheen gaan.
12. **Eén woord voor drie dingen: Check.**
    - "Check" in de werkbalk controleert het item.
    - "Check" op Try scoring rekent de score uit.
    - "Check answer" in de preview levert in.
    - Ik verwachtte drie verschillende woorden.
13. **Preview, Try it en Properties of this sitting.**
    - De statusbalk heet "Preview", de werkbalk en View-menu "Try it", de groep boven de speler weer
      "Try it".
    - Het paneel rechts heet "Properties of this sitting", maar de landmark heet "Result".
    - Zoeken op "preview" vindt niets (zie c).
14. **Twee plekken voor PNP.** De statusbalk heeft "Simulate PNP", de preview heeft "Supports the student asks
    for". Ik wist niet welke geldt.
15. **QTI-namen in de preview.**
    - "What happened" toont "Answered: RESPONSE = ChoiceA ChoiceC." en "“RESPONSE_WRONG” does not show:
      FEEDBACK is RESPONSE_RIGHT.".
    - "Values from outside" toont "Student (QTI_CONTEXT)".
    - Op de pagina heten dezelfde dingen "2", "7" en "Feedback, shown when the answer is right".
16. **QTI-namen in de standaardregels.** Rij 5 luidt "FEEDBACK becomes list (FEEDBACK, RESPONSE_WRONG)".
    Ik verwachtte "the feedback when the answer is wrong is shown".
17. **Melding blijft staan.** Na het wisselen naar Page bleef in de live-regio "RESPONSE has no "points per
    answer" table (mapping)" staan.
18. **"1 rule(s)"** in het venster Back to standard scoring.

## b · Item met getrokken getallen in een formule

**Gelukt:**
- "Compute a + b", met a en b als getrokken velden;
- de formule a + b, waarin na het vinkje "In formulas" de getrokken waarden staan;
- een korte-antwoordvraag met als goed antwoord de formule "= a + b";
- Citolab-preview toont "Compute 6 + 7. As a formula: 6 + 7".

**Niet gelukt:** de score in het log van de preview.

1. **Zoekresultaten met interne sleutels.**
   - Zoeken op "draw" toont "template.draws.again", "template.draws.show", "template.draws.lock" en
     "template.draws.remove".
   - Zoeken op "random" toont "template.value.from", "template.value.to", "template.value.step" en
     "template.value.words".
   - Ik verwachtte de labels uit het scherm.
2. **Item › Draws is uitgeschakeld.** Het is ook uitgeschakeld op een nieuw item zonder getrokken waarden.
   Ik zocht daar een begin, maar de weg is Insert › Template content › Value of a variable…. Ik verwachtte
   dat Draws me die weg wijst.
3. **Formule en getrokken waarde zijn niet gekoppeld.**
   - Na Value of a variable… (a en b) en een formule met a + b staat de formule er letterlijk. De student zou
     "a + b" zien.
   - Het vinkje "In formulas" staat uit, en zit alleen in Scoring › Variables › a › Fill in the value
     (ingeklapt).
   - Kies je de formule op de pagina, dan zijn de Properties leeg: alleen "Paragraph › Block".
   - Ik verwachtte het vinkje bij de variabele (Properties van het veld) of bij de formule. Of: aan, als
     de letter in de formule staat.
4. **Bijna dezelfde naam voor een veld, een antwoordvak en een formule.** Alle drie heten in Properties
   "Paragraph › Block". Ik verwachtte "Value of a", "Answer box" en "Formula".
5. **Equation of Formula.**
   - De knop heet Equation, het venster heet "Formula".
   - In Scoring heet de invoerbalk ook "Formula", maar daar gaat het om rekenregels.
   - Ik twijfelde of dit hetzelfde ding is.
6. **Hoe een getal getrokken wordt, staat op drie plekken anders.**
   - Het venster: From, Up to and including, In steps of.
   - Before the question: "RANDBETWEEN(min: 2, max: 9)".
   - Draws: "a whole number from 2 to 9".
   - Op Scoring › Variables staat a met "Starts at", maar niet hoe hij getrokken wordt.
7. **Variables vol QTI-woorden.**
   - Type: identifier, boolean, integer, float, directedPair, … .
   - "How many values": single, multiple, ordered, record.
   - Kind: "template".
   - "A grade needs a highest score. Give the questions points first, or set MAXSCORE."
   - In het venster Value of a variable heet hetzelfde "A whole number".
8. **"The values come from the template processing of the item itself."** Dit staat onder Draws. Elders heet
   het "Before the question".
9. **Accepted answers sluit niet met Escape.**
   - Na Short answer opent het popover Accepted answers. Escape sluit het niet.
   - Typen gaat dan naar de pagina erachter.
   - In mijn eerste poging (popover open, zoekbalk gebruikt, klik linksboven in de tekst, Home, typen) was
     het antwoordvak daarna verdwenen, zonder melding. Ik heb dit niet tot één oorzaak teruggebracht.
10. **"a+b" als goed antwoord.**
    - Bij "A whole number" accepteert het popover "a+b" zonder melding. De kantlijn geeft daarna "Error: The
      value "a+b" is not a valid integer.".
    - Die fout blijft staan nadat ik bij Properties "Correct answer from the variables" "= a + b" invul.
      Volgens de uitleg komt die formule toch in de plaats van de antwoorden op de pagina.
11. **De waarschuwing over een vaste sleutel** luidt: "The correct response of "RESPONSE" is fixed, but the
    question changes per clone … Set the key in template processing." Ik verwachtte "correct answer",
    "Before the question" en geen "clone" of "key".
12. **Set the correct answer weigert.**
    - Before the question › Set the correct answer meldt "There is no question with an answer yet.",
      terwijl de pagina een korte-antwoordvraag heeft. Twee keer geprobeerd.
    - De werkende weg zat in Properties van het antwoordvak.
13. **Score in de preview spreekt zichzelf tegen.**
    - Antwoord 13 op 6 + 7 geeft in "What happened" "Score: 0." en "The score of this player is not compared
      here".
    - Details toont toch een vergelijking: The editor 0, This player 1. Daaronder staat "0 differences …
      logged".
    - Ik verwachtte de score van de speler als kop, of een duidelijke reden waarom de editor 0 geeft.
14. **"Show the solution" zegt "This question has nothing to answer, so there is no solution."** De vraag
    heeft een antwoordvak met een goed antwoord.
15. **QTI-namen in het log van de preview.**
    - "Rules that ran" toont `qti-response-condition` en `qti-set-outcome-value`.
    - Het log toont "RESPONSE = 13".

## c · Toets met twee secties en een item uit een sectiebestand

**Gelukt** (met een pakket dat ik zelf geopend heb):
- secties A en B met elk een item;
- een sectiebestand ingevoegd;
- Try the test.

**Niet gelukt:**
- vanaf leeg een sectiebestand maken;
- vanaf leeg vragen aan de toets toevoegen;
- een Citolab-preview van de toets.

1. **Geen vragen toe te voegen vanaf leeg.**
   - Start › Test, daarna New in this package, een meerkeuzevraag gemaakt, en zelfs eerst opgeslagen.
   - Add questions… blijft zeggen: "Open a package with questions first (File › Open)."
   - Ik verwachtte de vraag die ik net in hetzelfde pakket maakte.
2. **Een sectiebestand maken kan niet.** Insert section from file… zegt "The package has no section files.".
   Ik vond geen opdracht om er een te maken, en zoeken op "section" gaf niets.
3. **De pakketboom telt verkeerd.**
   - Een nieuwe toets staat onder "Items" en "Tests" blijft 0.
   - Een toets die met File › New › Test in een geopend pakket gemaakt is, staat er helemaal niet in.
   - Het sectiebestand staat als map "sections" onder Items.
4. **De boom toont identifiers, de vensters titels.**
   - De boom toont "Q1", "Q2", "Q3" en "Extra".
   - Add questions en de Outline tonen "Is 2 prime?" en "Extra questions".
   - Ik verwachtte overal de titel.
5. **Opslaan geeft tegenstrijdige signalen.**
   - Na Save meldt de statusbalk "Saved".
   - Het pakketpaneel blijft "Untitled package · Not saved yet" tonen.
   - In een geopend pakket (lesson.zip) vraagt Save van de toets opnieuw "Save package" met naam "New
     test". Ik verwachtte dat de toets in lesson.zip komt.
6. **Een toets heeft geen Citolab-preview.**
   - De knoppen in de statusbalk (Page … Preview) en View › Try it zijn uitgeschakeld.
   - Er is alleen Try the test, een simulatie met "All right", "All wrong", …, zonder spelerweergave.
   - Zoeken op "preview" of "citolab" geeft 0 resultaten.
   - Ik verwachtte de toets te kunnen doorlopen zoals bij een item.
7. **Tellingen zonder het sectiebestand.**
   - De toetsrij zegt "2 items", maar er zijn er 3 (één in het sectiebestand).
   - Test score › Questions toont alleen q1 en q2.
   - Points en Maximum zijn "unknown" voor items met match_correct (1 punt). Daaronder staat "the maximum was
     (empty)".
8. **Try the test zonder score.** Na Run met "All right" toont Outcomes alleen "completionStatus unknown". Ik
   verwachtte een score, of de zin dat de toets nog geen score heeft (dat staat wel op het blad Test score).
9. **Interne verwijzingen in de toets.**
   - "Questions that are skipped still count in the maximum (ADR 0036)."
   - "Letters, digits, - and _; no dots (TEST-04)."
   - "Part part-1", "linear, per item".
10. **De statusbalk bij een toets** zegt "Item 1 of 1".
11. **File › New en Start verschillen.**
    - File › New heeft "Multiple choice question", maar geen "Short answer".
    - "Empty package later" is uitgeschakeld, terwijl Start de tegel "Empty package" toont.
    - New in this package maakt meteen een item, zonder te vragen wat.
12. **Package properties.**
    - File › "Package properties… later" is uitgeschakeld.
    - De pakketboom heeft wel een knoop "Package properties".

## Wat telkens terugkwam
- **Drie namen voor één ding:**
  - preview / Try it / sitting;
  - Check / Check / Check answer;
  - Equation / Formula;
  - Before the question / template processing;
  - correct answer / correct response / key.
- **QTI-identifiers en regelcodes waar de pagina gewone namen heeft:** RESPONSE, FEEDBACK, ChoiceA,
  QTI_CONTEXT, ADR- en TEST-codes, `qti-…`.
- **Menu-items met "later" voor dingen die elders in de app al werken.**
