# Samenhangsronde 2026-12-12 · UX-jury

## Oordeel

1. Per onderdeel is de app vaak goed: meerkeuze, Add feedback, het pakketblad en de Citolab-preview zijn rustig en in gewone taal.
2. Als geheel voelt hij nog niet als één product: elk ontwerp heeft eigen woorden, eigen knoppen en een eigen opbouw van Properties.
3. Drie van de vijf docenttaken lopen vast: een plaatje in een antwoord, een gedeelde tekst (maken én in de preview zien), en de tekst van toetsfeedback.
4. De menu's wekken wantrouwen: 45 items staan op "later", terwijl veel daarvan elders al werkt (Cut/Copy/Paste, Move up, Glossary, Tool, Variables).
5. Eén ding heeft vaak drie of vier namen; een vraag heet "Untitled item", "Capital", "item-1" of "Qe item", afhankelijk van waar je kijkt.
6. QTI-jargon en interne codes lekken door: i18n-sleutels in zoeken, AUTH-12, TEST-04, ADR 0036, RESPONSE_RIGHT, QTI_CONTEXT, PNP.
7. De uitstraling volgt de visie (rustig, systeemletter, geen AI-look); alleen de toetseditor wijkt af met een muur van omkaderde knoppen.
8. Advies: eerst een samenhangsronde vóór nieuwe functies: één woordenlijst, menu's die naar bestaande plekken wijzen, één opbouw voor Properties, en de drie blokkades.

## Werkwijze

- Werkboom op `0e0e00e`, e2e-build (`vite build --mode e2e`) geserveerd met `vite preview` op poort 4603. Chromium 1280×720 via Playwright, één browser tegelijk.
- Alles is gedaan met klikken en toetsen, zoals een docent dat doet.
- Het venster van het besturingssysteem kan het script niet bedienen. Bij openen en opslaan heb ik daarom, net als ontwerper-a, het gekozen bestand via de testhaak `__qti3.controller.nextPick` klaargezet.
- Voor de gedeelde tekst heb ik een pakket gemaakt van de voorbeeldbestanden in `docs/ontwerpen/09-stimuli-companion/variant-d/bron/samples/` (wadden.zip). Vanaf leeg lukte dat niet; zie P1-2.
- Schermafdrukken staan in `/tmp/claude-1000/s/158815333352/scratchpad/samenhang-ux/shots/`. Hieronder staat alleen de bestandsnaam.

## Taken

| Taak | Uitkomst |
|---|---|
| Open vraag (Long answer) | **Gelukt.** Typen, Long answer invoegen, prompt typen, preview werkt. Hapert op "rubric block" (P2-3), "Rule AUTH-12" (P2-2) en dubbele puntenvelden (P2-4). |
| Koppelvraag met afbeeldingen | **Niet gelukt.** Match pairs kent alleen tekst. Drag pictures onto a picture vraagt een bestandsnaam om te typen (P1-1). |
| Gedeelde tekst bij twee vragen | **Niet gelukt vanaf leeg** (P1-2). Met een bestaand pakket lukt koppelen via het pakketblad, maar de preview toont de tekst niet (P1-3). |
| Toets met feedback | **Niet gelukt.** Vragen toevoegen lukt in een geopend pakket. Toetsfeedback heeft alleen een titel; de tekst "comes in a later version" (P1-4). |
| Item exporteren en weer openen | **Gelukt, met haperingen.** Export geeft `Untitled-item.xml` met `title=""`. Openen opent een pakket, maar geen document (P2-6). |

---

## P1 · blokkeert een docent

### P1-1 · Geen plaatjes in antwoorden en koppelitems
- **Plek.** Insert question › Match pairs, Multiple choice, Connect pairs (en verwante soorten). Drag pictures onto a picture › Pictures and labels students drag.
- **Probleem.**
  - Elk antwoord en elk koppelitem is een kaal tekstveld. Met de cursor in "Left item 1" zet Picture (werkbalk of Insert) het plaatje onder de vraag, buiten het antwoord, zonder melding.
  - De kantlijn zegt intussen "This choice is empty: add text or a picture.", dus de app belooft iets wat hij niet kan.
  - Bij Drag pictures onto a picture kun je een plaatje om te slepen alleen toevoegen door een pad of adres te typen. "Choose file…" ontbreekt, terwijl het insertvenster en Picture… die knop wel hebben.
- **Bewijs.**
  - `33-match-after-picture.png`, `34-match-pic1.png`: het plaatje staat als alinea onder de vraag.
  - `42-ggm-addpicture.png`: alleen een veld "Picture file or address" met "Add picture"; er opent geen bestandskiezer.
- **Visie en rubric.** Visie "een afbeelding plakken zoals in Word" en volledigheid (QTI staat flow-inhoud in keuzes toe); leerbaarheid 3×, volledigheid 3×.
- **Richting.**
  - Laat Picture… (en plakken en slepen) werken in elk antwoord en elk koppelitem, met dezelfde dialoog als overal.
  - Geef de lijst met sleepplaatjes dezelfde knop "Choose file…".
  - Kan het ergens niet, schakel Picture dan uit met de reden, net als bij "Short answer" in Insert question.
- **Omvang.** L (keuzes rijk maken), S (Choose file bij sleepplaatjes).

### P1-2 · Een gedeelde tekst kun je niet maken, en een geopende tekst opent als leeg item
- **Plek.**
  - Start-tegel Stimulus ("Not built yet"), File › New › Stimulus (later), Insert › Shared stimulus… (later).
  - View › Package sheet en Ctrl+Shift+K.
  - De pakketboom.
- **Probleem.**
  - Vanaf leeg is er geen weg naar een gedeelde tekst. Alle ingangen staan op later. Het pakketblad zegt "Open a package first", ook nadat het pakket is opgeslagen; het paneel toont dan "Untitled package".
  - Open je een bestaand pakket, dan staat de gedeelde tekst niet onder Stimuli (0) maar als map "stimuli" onder Items.
  - Dubbelklik op "Tide table" opent een **leeg item**: kantlijnfout "There is nothing to show yet", de balk "With this question the student may use", de tab Item en de statusbalk "Item 1 of 7". De docent kan zo denken dat de tekst weg is.
  - Bewerken lukt alleen vanuit een vraag die de tekst gebruikt (Enter of dubbelklik op het grijze blok).
- **Bewijs.**
  - `53b.png` (na Ctrl+Shift+K blijft het blad weg) en `58-sheet-after-save.png` (status "Open a package first: the sheet shows the questions of a package." terwijl het paneel een pakket toont).
  - `63-wadden-open.png` (boom).
  - `65-stimulus-open.png` (leeg item).
- **Visie en rubric.** Volledigheid 3× (stap 9 in 03-ontwerpproces), leerbaarheid 3×. Bevestigt en verbreedt ontwerper-a c3 (de boom telt verkeerd) en c5 (opslaan geeft tegenstrijdige signalen).
- **Richting.**
  - Eén ingang "New › Shared text" (Start, File › New en Insert › Shared text…), die meteen in de huidige vraag wordt geplaatst.
  - Sorteer de boom op soort document, niet op map.
  - Open een stimulus in een eigen documentvlak zonder vraag-onderdelen.
  - Laat het pakketblad werken voor elk pakket in het paneel, ook een onopgeslagen.
- **Omvang.** M (boom en openen), M (nieuwe gedeelde tekst), S (pakketblad zonder opslaan).

### P1-3 · De preview laat de gedeelde tekst weg
- **Plek.** Status › Preview en Ctrl+F2, bij een vraag die een gedeelde tekst gebruikt.
- **Probleem.** Tides 5 vraagt "How many hours are there between the two low tides on Monday?". Op het vel staat de getijdentabel; in de preview ontbreekt hij. De vraag is daar niet te beantwoorden. Hetzelfde geldt voor Wadden 4 nadat ik de tekst daar via het pakketblad gebruikte.
- **Bewijs.** `66-item-with-stimulus.png` (vel met tabel), `109-tides5-preview.png` en `71-w4-preview.png` (preview zonder tabel).
- **Visie en rubric.** Visie "WYSIWYG met de echte renderer"; foutpreventie 2×. Het vel zegt "The player decides where it shows", maar de preview laat de tekst helemaal weg.
- **Richting.** Geef de gedeelde tekst mee aan de preview (naast of boven de vraag, zoals het vel). Kan de speler het niet, zeg dat dan in "What happened".
- **Omvang.** M.

### P1-4 · Toetsfeedback heeft geen tekst
- **Plek.** Test › blad Test score › Feedback › Add feedback.
- **Probleem.**
  - Een rij krijgt Title, From (points), When, For en Show or hide. De tekst die de kandidaat ziet kun je nergens schrijven: "The text of each feedback is written in its own document tab; that comes in a later version."
  - De drempel staat in punten, terwijl de kolom Points van dezelfde vragen "unknown" zegt (bevestigt ontwerper-a c7).
  - Itemfeedback gebruikt een heel ander model: een dialoog met Where en When in zinnen, en de tekst op het vel. De docent leert het concept feedback dus twee keer.
- **Bewijs.** `80-test-score-sum.png` (de rij "Well done", met de zin over de latere versie).
- **Visie en rubric.** Volledigheid 3× (`qti-test-feedback` inhoud), consistentie 2×.
- **Richting.**
  - Laat Add feedback bij de toets hetzelfde venster openen als bij een item (Where = "At the end of the test", When = "score from … points"). Schrijf de tekst daarna op een vel, net als bij een item.
  - Los eerst "unknown" op voor items met standaardscoring.
- **Omvang.** M (tekst schrijven), S (maximum bekend bij match_correct).

### P1-5 · Menu's die "later" zeggen voor wat al werkt, en sneltoetsen die niets doen
- **Plek.**
  - Alle hoofdmenu's: 45 items "later" en twee Start-tegels "Not built yet".
  - Help › Keyboard shortcuts.
- **Probleem.**
  - Een docent zoekt in de menu's, zoals in Word. Daar staat bij een groot deel dat het nog niet kan, terwijl het elders wel werkt:
    - Edit › Cut, Copy en Paste staan op later, maar Ctrl+C en Ctrl+V werken op het vel.
    - Edit › Move up en Move down staan op later, met als sneltoets Alt+↑. Het vel zegt "Alt+Shift+arrows move it" en het objectmenu heeft wel Move up.
    - Insert › Glossary term… staat op later; "Add to the glossary…" bestaat in het Shift+F10-menu.
    - Format › Speech › Pronounce as… staat op later; "Say how it sounds" bestaat.
    - Format › Language of selection… staat op later; Properties heeft "Language of this text".
    - Insert › Tool for students (4× later) bestaat als "+ Tool" boven het vel.
    - Insert › Shared stimulus… staat op later; het pakketblad heeft "Use … in other questions".
    - Item › Advanced › Variables, Response processing, Template processing en Catalog staan op later; ze bestaan als Scoring › Variables, Scoring › Rules, Before the question en de catalogusdialoog.
    - File › Package properties… staat op later; de boomknoop "Package properties" doet niets bij klikken.
    - Item › Feedback…, Accessibility… en Item settings… (ontwerper-a a9 en a11).
  - De sneltoetsenlijst belooft F1 (help) en Ctrl+F (Find and replace). Geen van beide doet iets.
  - F9 betekent volgens de lijst "Draw again", maar in Try scoring betekent F9 "Check" (ontwerptrouw 0034).
- **Bewijs.**
  - `01-menu-Edit.png` en de menudumps (`11-sub-*.png`).
  - `93-shortcuts.png`.
  - Stappen: typ "Hello world", Shift+Home, Ctrl+C, End, Enter, Ctrl+V. Daarna staat de tekst er twee keer, met de statusmelding "Pasted from a web page. Report above the page (F6)." terwijl hij uit de app zelf kwam.
- **Visie en rubric.** Visie "native-aanvoelende menu's en sneltoetsen"; leerbaarheid 3× en consistentie 2×. Bevestigt en verbreedt ontwerper-a "Menu-items met later".
- **Richting.**
  - Regel: een menu-item dat elders al werkt, roept die plek aan.
  - Wat echt nog niet bestaat, verdwijnt uit het menu. Of het komt samen in één item "Coming later…", zodat het menu niet half grijs is.
  - De sneltoetsenlijst toont alleen werkende toetsen.
  - Eén betekenis per toets: Move = Alt+Shift+pijlen overal, F9 één ding.
- **Omvang.** M (menu's herbedraden), S (lijst opschonen).

---

## P2 · verwart

### P2-1 · Eén ding, veel namen (bundel naamgeving)
Eén oorzaak: er is geen gedeelde woordenlijst. Elk ontwerp koos eigen woorden. Ontwerper-a gaf al vijf reeksen ("Wat telkens terugkwam"); hieronder volgen aanvullingen, met bewijs.

| Begrip | Namen in de app | Waar |
|---|---|---|
| Een vraagbestand | Untitled item (tab), Capital of Qe item (boom, uit de bestandsnaam), item-1 (pakketblad, `<code>`), "Seals 6: counting" (Add questions), "Question 1" (Scoring), titel leeg in de export | `88-reopened.png`, `60-sheet.png`, `89-*.png`. De Item-tab zegt bij Title: "Shown in the package panel and in test outlines", maar de boom toont de bestandsnaam. |
| Item | toetsvraag (boom, Item-menu), keuze ("Left item 1", placeholder "Item", Shift+F10 "Delete item", "Item properties"), sectie "This item" in Properties van een koppelvraag | `30-match-inserted.png`, `35-match-shiftf10.png` |
| Gedeelde tekst | Stimulus (Start, File › New, boom "Stimuli"), Shared stimulus (Insert), Shared text (vel en pakketblad) | `64-wadden-sheet.png`, `66-*.png` |
| Hulpmiddel | Tool (+ Tool), Tool for students (Insert), Material/Materials (pakketblad), Companion materials (Item › Advanced, Structure) | `60-sheet.png`, `101-structure.png` |
| Instructie voor beoordelaar | "rubric block" (kantlijn), "For the scorer" (Properties), "Instructions for a role…" (Insert) | `22-open-props.png` |
| Feedback na antwoorden | Feedback after answering (Insert), In a pop-up after submitting (Add feedback), Feedback in a window after answering (Structure) | `83-fb-dialog.png`, `101-structure.png` |
| Soort vraag | menu "Match pairs" en kader "Matching question"; "Drag pictures onto a picture" en "Picture gap question"; "Long answer" en "Long answer question" | `30-*.png`, `41-*.png` |
| Toevoegen en weghalen | "+ Left item", "+ Tool", "Add answer", "Add label", "Add area", "Add questions…"; "Remove" (labels, toetsfeedback), "Delete" (object, outline), "Delete item" (keuze), "Remove variable" | diverse |
| Student | student (item, preview), candidate (Test score › Feedback) | `80-*.png` |

- **Visie.** "Taal van de gebruiker, niet van de spec"; consistentie 2×.
- **Richting.** Eén woordenlijst (Engels; later ook Nederlands) als bron voor de i18n-sleutels, met een vaste term per begrip. Bijvoorbeeld:
  - Question voor het bestand;
  - Answer, of Left/Right *option*, voor keuzes;
  - Shared text;
  - Tool;
  - Note for the scorer;
  - Add …/Delete ….

  Het kaderlabel is gelijk aan de menunaam. Toon overal de titel, en vraag bij opslaan of de eerste export om een titel als die leeg is.
- **Omvang.** M (woordenlijst en teksten), S (titel tonen).

### P2-2 · Interne codes en QTI-namen in teksten voor de docent (bundel)
Ontwerper-a (a15, a16, b1, b7, b11, b15, c9) heeft er veel genoemd. Ik bevestig die en voeg toe:
- **Zoeken (Alt+Q) is het ergst.**
  - Zoek je "feedback", dan krijg je o.a. `feedback.add.whenSetting · Properties · identifier`, `testView.score.col.forSetting · Test outline · qti-test-feedback` en `feedback.modal.showHideSetting`.
  - Daarna volgen ruim 25 losse waarden: "1", "2", "yes", "no", "Same as above: no (default)".
  - Zoek je "reading text", dan krijg je "Setting · Properties · rt".
  - Zoek je "shared" of "stimulus", dan krijg je alleen de twee later-items.
  - Bewijs: `77-search-feedback-in-test.png`.
- **Properties.**
  - Feedbackblok: Outcome "FEEDBACK" en Condition "RESPONSE_RIGHT" als vrije tekst (`98-fb-props.png`). Dat was al herstelpunt 3 van ADR 0042 in de ontwerptrouwronde, en staat nog open.
  - Long answer: "Stored in: SCORE … (SCORE_…)" en "An XML Schema pattern, not a JavaScript one." (`23-open-scoring.png`).
- **Kantlijn "Why".** "This is a choice of the editor, not a rule of the specification. Rule AUTH-12."
- **Toetsfeedback.** Het label "Title of feedback FB_1" (aria).
- **Pakketblad.** Code-identifiers achter elke vraagnaam. De zin "Each question gets a reference and the package a dependency" (`67-use-in-other.png`).
- **Statusbalk.** "Simulate PNP"; taal "en" naast "English (UK)" bij andere items (`70-w4.png`).
- **Richting.** Zoeken toont alleen labels die op het scherm staan, en nooit losse optiewaarden. Identifiers, regelnummers en ADR-codes verschijnen alleen met View › Show QTI names. Feedback-voorwaarden worden een keuzelijst in gewone taal, zoals in Add feedback.
- **Omvang.** M.

### P2-3 · Properties zijn per elementsoort anders opgebouwd
- **Plek.** Properties-paneel.
- **Probleem.** Kopjes, volgorde en wat er staat, verschillen per soort:

  | Geselecteerd | Kop | Secties |
  |---|---|---|
  | Alinea | Paragraph | Language · Look and classes · Advanced · Attributes |
  | Feedbackblok | Feedback | (losse velden) · Look and classes · Advanced · Attributes |
  | Plaatje | **Paragraph › Block** | Advanced · Attributes |
  | Meerkeuze | Question | How students answer · Correct answer · Answer variable and more · Scoring · Attributes |
  | Long answer | Question | How students answer · Correct answer (*met Scoring erin*) · Look · Restrict the answer · Answer variable and more · Attributes |
  | Match pairs | Question | Pairs students may make · Look · This item · Attributes · Answer variable and more · Scoring · **Attributes** (2×) |
  | Drag pictures | Question | How students answer · Correct pairs · … · Look · **Look** (2×) · Answer variable and more · Scoring · Attributes |
  | Toets | Test · New test | General · Time · More at this level; tabs "Properties \| Try the test" in plaats van "Properties \| Item \| Accessibility" |

  - Een plaatje heeft in Properties geen bestand, maat of beschrijving. Die staan alleen in het Shift+F10-menu en op de tab Accessibility.
  - De tab Accessibility van een vraag zegt alleen "The ARIA attributes of this object are in Properties › Attributes." (`91-a11y-tab.png`).
  - De tellers achter kopjes: zie ontwerper-a a3.
  - Uitlijning (Left/Centre/Right) en "Indent first line" zijn selectievakjes, terwijl je er maar één kunt kiezen.
- **Bewijs.** `22-open-props.png`, `30-match-inserted.png`, `41-ggm-inserted.png`, `98-fb-props.png`, `103-picture-selected.png`, `74-test-new.png`.
- **Visie en rubric.** Consistentie 2×, leerbaarheid 3×. Ontwerper-a b4 zag "Paragraph › Block" bij een veld en een formule; het geldt ook voor plaatjes.
- **Richting.** Eén sjabloon voor elke soort:
  1. Kop met de soortnaam.
  2. Wat het is (inhoud).
  3. Hoe studenten antwoorden.
  4. Goed antwoord en punten (altijd samen, altijd op dezelfde plek).
  5. Uiterlijk.
  6. Toegankelijkheid.
  7. Meer (identifiers, attributen).

  Elke sectie komt één keer voor. Uitlijning wordt een keuzerondje of een knoppengroep.
- **Omvang.** M.

### P2-4 · Punten staan op twee plekken met twee namen
- **Plek.** Long answer: Properties › Correct answer › "Highest score" tegenover Scoring › Points met de kolommen "Points" (invoer) en "Highest" (tekst).
- **Probleem.** Hetzelfde getal heet hier Highest score, daar Points en Highest. Het staat onder het kopje "Correct answer" bij een vraag zonder goed antwoord. Try scoring toont "SCORE 0.0 / MAXSCORE 1.0".
- **Bewijs.** `23-open-scoring.png`.
- **Richting.** Eén term ("Points") en één veld per vraag, dat zowel in Properties als in Scoring staat. Gebruik gewone woorden in Try scoring. Dit sluit aan bij ontwerper-a a1 (deelpunten) en a6 (schrijfwijze van getallen).
- **Omvang.** S.

### P2-5 · De pakketboom kan niets met zijn eigen inhoud
- **Plek.** Navigatie Package.
- **Probleem.**
  - Met rechtsklik op een vraag gebeurt niets.
  - Shift+F10 opent het objectmenu van het vel ("Edit text", "Change question type…"), niet een menu voor het bestand.
  - Delete doet niets.
  - Hernoemen, dupliceren en verwijderen van een vraag kan nergens.
  - Na een wijziging schuift de vraag naar onderen in de lijst (Wadden 4 stond derde en kwam onderaan).
  - Twee nieuwe items heten allebei "Untitled item", in tab en boom.
- **Bewijs.** `95-tree-menu.png`, `70-w4.png` (volgorde), `51-package-sheet.png` (twee keer Untitled item).
- **Visie.** Word-achtige bestandsomgang; leerbaarheid 3×.
- **Richting.** Een contextmenu op de boom (Open, Rename, Duplicate, Delete, Add to test…), een vaste sortering, en "Question 2" als werknaam.
- **Omvang.** M.

### P2-6 · Openen en opslaan volgen het Word-model niet
- **Plek.** Start › Open a file or package…, Ctrl+O, Save.
- **Probleem.**
  - Open je een los `.xml`-item, dan wordt het pakketpaneel "capital" met de vraag "Capital", maar er opent geen tab; de focus staat op de boom.
  - Open je een bestand terwijl een ander document open is, dan blijft de oude tab staan en wisselt alleen het paneel. Het lijkt dan alsof je het nieuwe bestand bewerkt.
  - "Recent" blijft "No recent items".
  - Export levert `Untitled-item.xml` met `title=""`.
  - Opslaan: zie ontwerper-a c5. Ik bevestig het: na Save "Saved 14:00", terwijl het paneel "Untitled package · Not saved yet" blijft tonen.
- **Bewijs.** `88-reopened.png`, `89-open-xml-from-start.png`, `57-after-save.png`.
- **Richting.**
  - Een geopend document opent direct in een tab; een pakket opent zijn eerste vraag of het pakketblad.
  - Recent vult zich.
  - De bestandsnaam bij export volgt de titel, en een titel is verplicht bij de eerste export.
- **Omvang.** M.

### P2-7 · Elk ontwerp heeft een eigen bedieningsmodel
- **Plek.** Itemvel, toetsoutline, scoring, pakketblad.
- **Probleem.**
  - Tabs staan in Scoring boven (Points, Variables, Rules) en in de toets onder (Outline, Test score, Rules).
  - Itembewerking gebruikt een werkbalk met iconen. De toetseditor zet 13 omkaderde knoppen in vier rijen boven de outline.
  - Er staat een vaste uitlegalinea onder elk raster: vel, outline, pakketblad.
  - Met een toets open blijven het Item-menu ("Change question type…", "Check item") en Insert › Question en Template content actief. Er is geen Test-menu.
  - De statusbalk zegt "Item 2 of 2" bij een toets en bij het pakketblad, en "Item 1 of 7" bij een gedeelde tekst.
- **Bewijs.** `74-test-new.png`, `23-open-scoring.png`, `62-bio-sheet.png`, `65-stimulus-open.png`.
- **Visie.** "Dichte maar ademende werkruimte", native menu's die meebewegen met het document; consistentie 2×, uitstraling 1×.
- **Richting.**
  - Eén plek voor bladtabs (onder, zoals Excel, zoals ADR 0034 al vroeg).
  - De toets krijgt dezelfde werkbalkvorm met een overloopmenu.
  - Het tweede menu volgt het documenttype: Item, Test of Shared text.
  - De uitleg over toetsen staat achter F1 of een "?"; hij staat niet permanent in beeld.
  - De statusbalk noemt het documenttype.
- **Omvang.** M.

### P2-8 · Een fout zodra je begint
- **Plek.** Start › Item.
- **Probleem.** Een leeg item opent met een rode kantlijnfout: "There is nothing to show yet: add text, a picture or an interaction." In de statusbalk staat "1 error". Ontwerper-a a2 zag hetzelfde bij meerkeuze; het geldt dus voor elk nieuw document.
- **Bewijs.** `10-new-item.png`.
- **Richting.** Problemen met onvoltooid werk tonen pas na de eerste bewerking of bij Check, of als "To do" in plaats van "Error".
- **Omvang.** S.

---

## P3 · polish

1. **Drie balken boven het vel.** "Show as / Paragraph marks", "Read aloud" en "With this question the student may use" staan in drie stroken boven het vel, naast de vaste uitleg "Esc selects the block…". Dat kost op 720 px hoogte een kwart van het scherm. Richting: één strook, en de uitleg naar F1. (S) `10-new-item.png`
2. **"In the margin" staat onder het vel, niet ernaast.** Bij 1280 px valt de kantlijn onder de pagina. Richting: naast het vel vanaf 1280 px, of een kantlijnbalk zoals de opmerkingen in Word. (S) `10-new-item.png`
3. **Uitgeschakelde knoppen met een stippelrand.** Check en Try it op Start, en Move up en Delete in de toets, zijn gestippeld omkaderd. Dat oogt onaf; Word grijst alleen de tekst. (S) `00-start.png`, `74-test-new.png`
4. **Een geannuleerd plaatje blijft in Media.** Choose file en daarna Cancel maakt Media 2. (S) stap in `t6`.
5. **"The standard does not allow this here. It can go after the block you are in."** Short answer en Hint button zijn in Insert question uitgeschakeld als de cursor in een vraag staat. Word zou het invoegen na het blok. Richting: invoegen na het blok en dat melden. (S)
6. **Paste meldt "Pasted from a web page"** bij plakken uit de app zelf. (S)
7. **De correcte-parenmatrix.** Koppen "Left item" tegenover "right item A" (kleine letter). (S) `30-match-inserted.png`
8. **"Use … in other questions"** vinkt stilzwijgend de geselecteerde rij aan ("Used by 1 question now" terwijl een andere vraag de tekst gebruikt), en het resultaat wordt "used by 3". (S) `67-use-in-other.png`

---

## Wat van eerdere rondes nog geldt

- **Gebruikerstest 2026-12-04:**
  - #2 (typen vervangt de vraag) is opgelost: na Start › Multiple choice staat de cursor in de prompt.
  - #3 (de preview was een plaatshouder) is opgelost: Citolab is de standaard.
  - #6 (geen bestandskiezer) is opgelost in Picture en in het grafische insertvenster, maar niet bij de sleepplaatjes (P1-1).
  - #11 (QTI-namen in Result) geldt nog (ontwerper-a a15).
- **Ontwerptrouw 0042, herstelpunt 3** (geen identifiers in de labels van feedback) geldt nog (P2-2).
- **Ontwerptrouw 0034:** de tabbladen staan nog boven (P2-7). F9 heeft nu twee betekenissen (P1-5).

## Hoe dit aansluit op ontwerper-a

- **Bevestigd met eigen stappen:**
  - a3: de tellers;
  - a9 en a11: Item-menu "later";
  - a12 en a13: Check en Preview/Try it, ook "Try it" Ctrl+F2 tegenover "Try this question" Ctrl+Shift+F2;
  - a15: QTI_CONTEXT;
  - b1: zoeken, nu breder (P2-2);
  - b4: Paragraph › Block, ook bij plaatjes;
  - c3, c5 en c7.
- **Verfijnd:**
  - c3 geldt ook voor gedeelde teksten, en het openen ervan levert een leeg item op (P1-2);
  - "Menu-items met later" telt 45 items, waarvan minstens 18 elders werken (P1-5);
  - de naamreeksen zijn aangevuld (P2-1).
- **Niet opnieuw getest:** deelpunten, Insert function, template-items, Accepted answers en Escape (a1, a4, a5, b2–b14). Die punten laat ik staan zoals ze zijn.
