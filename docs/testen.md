# Testen: de webversie lokaal starten en een uur handtest

Dit is voor de eerste tester. Je doorloopt als docent in ongeveer een uur de belangrijkste dingen. Per
stap staat wat je zou moeten zien. Klopt iets niet, noteer dan het stapnummer en wat je zag.

## 1. De webversie lokaal starten

Nodig: Node.js 24 en pnpm (zie `README.md`, "Prerequisites").

```sh
corepack enable          # eenmalig; pnpm staat vast in package.json
pnpm install
pnpm dev                 # open http://localhost:5173 in Chrome of Edge
```

- Gebruik Chrome of Edge. Daar opent en bewaart de app bestanden met het eigen bestandsvenster van de
  browser. In Firefox en Safari kan alleen een download gemaakt worden.
- Poort 5173 bezet? `pnpm --filter @qti3-editor/web dev -- --port 5180`.
- De QTI 2.x-voorbeelden staan in `spec/examples-qti2/qtiv2p2-examples/items/` (zie `spec/README.md` als de
  map ontbreekt: `node spec/tools/fetch-qti2.mjs`).
- Er is geen Ctrl+N in de webversie. Nieuwe dingen maak je met de tegels op het Start-tabblad, het
  plusje bij het pakket of het opdrachtenvenster (Alt+Q, "Search commands…").
- Op een Mac in de browser zijn de toetsen ⌘K (opdrachtenvenster), ⌘S en ⌘Z in plaats van Alt+Q, Ctrl+S
  en Ctrl+Z. Lees de toetsen in de stappen hieronder dan zo.
- Firefox en Safari kunnen niet terugschrijven naar je bestanden. Opslaan is daar downloaden: de eerste keer
  opent het venster "Download your package", daarna downloadt Ctrl+S meteen een .zip, zonder het venster
  "Save" en zonder "Saved" in de statusbalk. Stap 11 en 15 zien er daar dus anders uit; controleer dan het
  gedownloade bestand.

## 2. Handtest (ongeveer 30 stappen)

### Een item maken

1. **Starten.** Open de app. Je ziet het Start-tabblad met de tegels Item ("A blank page for one or more
   questions"), Multiple choice, Short answer, Test, Shared text en Empty package, en "Open a file or package…". Bovenaan staat het menu. Rechts staat de kolom voor de eigenschappen, met de kop Selection en de tekst "Nothing open.". De tabbladen Selection, Item en Accessibility verschijnen daar zodra er een item open is (stap 2).
2. **Nieuw item.** Kies de tegel Item. Er opent een tabblad "Untitled item" met de cursor op een lege
   regel. Typ als eerste regel `Rivers of the Netherlands`, Enter, en op de tweede regel
   `Which river is the longest in the Netherlands?`. Het tabblad heet nu "Rivers of the Netherlands". (De
   tegels Multiple choice en Short answer maken meteen een vraag; dan staat de cursor in die vraag en sla je
   stap 3 over.)
3. **Meerkeuzevraag.** Alt+Q, typ `Multiple choice`, Enter (of werkbalk "Insert question" › Multiple choice). Onder de tekst komt een kader "Multiple choice,
   3 answers". Vul de antwoorden A, B, C (`The Rhine`, `The Meuse`, `The IJssel`) en klik bij A op "Mark
   correct". Zolang er geen goed antwoord is, staat in de statusbalk "to do" met een aantal. Na "Mark
   correct" verschijnt een vinkje bij A, onder het kader staat "1 correct · students pick one" en de "to do"
   is weg.
4. **Een tweede vraagsoort.** Maak met het plusje bij het pakket (linksboven, naast "Untitled package")
   een nieuw item "Short answer". Typ `Name the capital of the Netherlands.`. Het kader "Answer box" staat
   onder de tekst. Het item heet in het pakket "Short answer 1".
5. **Afbeelding.** Zet de cursor in een tekstregel van het eerste item en kies in de werkbalk het
   afbeeldingsicoon. In het venster "Picture": kies een bestand ("Choose file…") en vul bij "Description for
   people who cannot see the picture" een beschrijving in (of vink "Decorative only" aan). Je ziet de
   afbeelding op de pagina en in het pakket onder Media. Laat je de beschrijving leeg en vink je niets aan, dan
   blijft het venster open met "Describe the picture, or mark it as decorative."
6. **Tabel.** Zelfde plek, werkbalkicoon tabel. Kies 3 kolommen en 3 rijen, vink "The first row names the
   columns" aan, OK. Er staat een rooster op de pagina. De lege kopcellen geven waarschuwingen in de marge
   ("This header cell is empty"): vul ze in en de waarschuwingen verdwijnen.
7. **Scoring.** Klik rechtsonder op "Scoring". Je ziet "Standard scoring: right or wrong." en een tabel met per
   vraag het antwoordtype, hoe punten gegeven worden en het aantal punten. Wijzig het aantal punten van
   de meerkeuzevraag: "Maximum points" gaat mee.
8. **Preview.** Klik rechtsboven "Preview" (of onderaan het tabblad Preview). Je ziet de vraag zoals de student
   hem krijgt, met "Submit". Kies een antwoord en klik "Submit". Onder "What happened" staat wat er gebeurde,
   met de score; feedback voor de student zie je alleen als je die bij de vraag hebt geschreven. Met "Back to
   editing" ga je terug. De preview start met 1 poging.

### Een toets met twee items

9. **Toets maken.** Start-tabblad, tegel Test. Er opent "New test" met de knoppen "Add test part", "Add
   section", "Add items…". De regels Test, Part 1 en Section A staan al in de opbouw.
10. **Items toevoegen.** Klik "Add items…", kies het eerste item, "Add". Doe het nog eens voor het tweede.
    Onder Section A staan nu beide items, met de titel; "2 items" en de totaalpunten staan bij Test.
    Een item dat al in de toets zit, heet in de lijst "in the test".

### Opslaan en weer openen

11. **Opslaan.** Ctrl+S in het eerste item. Je ziet het venster "Save": kies een naam (Name) en bij "Save
    as" "One file (.zip)", dan "Save". De statusbalk zegt "Saved" met de tijd en het pakketpaneel toont de
    naam van het pakket. Ctrl+S bewaart het hele pakket: ook het tweede item en de toets staan erin (hun
    tabbladen hebben geen punt meer). Ctrl+S in een ander tabblad van het pakket bewaart zonder venster.
    In de desktopapp is er geen venster "Save": Ctrl+S opent meteen het venster "Save as" van het systeem
    met een voorgestelde naam (.zip). Een map kies je daar met File > "Save as folder…".
12. **Sluiten en opnieuw openen.** Kies File > "Close package": alle tabbladen van het pakket gaan dicht en
    je ziet het Start-tabblad. Kies daar "Open a file or package…" en het zojuist bewaarde .zip. Het pakket
    opent met het tabblad "Packing list" en in het pakketpaneel Items (2), Tests (1). Dubbelklik een item: het
    opent zoals je het liet. (Open je een pakket dat nog open is, dan kom je terug op het tabblad waar je
    was.)

### QTI 2.x importeren

13. **Een 2.x-voorbeeld openen.** "Open a file or package…" en kies `hottext.xml` uit
    `spec/examples-qti2/qtiv2p2-examples/items/`. Boven het item staat een balk: "Converted from QTI 2.2.
    2 things were changed, 1 to check under Show details. It is saved as QTI 3.0.1 in a new file: the QTI 2.x
    original stays as it is." (Is er niets na te kijken, dan staat er "and nothing is left to look at"; bij een
    bestand met meer werk "… need your attention".) Het item opent
    als "Identifying Sentence Errors" met een selecteer-woorden-vraag.
14. **Het rapport.** Klik "Show details": per wijziging staat een zin in gewone woorden. Gelijke meldingen
    staan als één regel met een aantal en regelnummers. "Copy report" en "Save report…" geven dezelfde
    tekst. "Dismiss" haalt de balk weg.
15. **Opslaan als QTI 3.** Ctrl+S opent het venster "Save" met een nieuwe naam (`hottext-qti3`); kies "This
    question only (.xml)" of "One file (.zip)". In de desktopapp opent meteen het venster "Save as" van het
    systeem met `hottext-qti3.xml`. Het 2.x-bestand blijft zoals het was. Controleer
    in de bestandsverkenner dat het origineel niet is veranderd. Een heel pakket kun je ook proberen:
    `spec/examples-qti2/qtiv2p2-examples/CAT/CAT_Test01_Adaptive_CitoCat/CAT_Test01_Adaptive_CitoCat.zip`.
    Het opent als tabblad "Packing list" met de balk "Converted from QTI 2.2. 14 things were changed. …", een
    lijst van 11 items plus de toets en onder "Not right yet" waarschuwingen over identifiers die niet
    overeenkomen (zo staan ze in het origineel), in een paar seconden.

### Zoeken, ongedaan maken, controleren, exporteren

16. **Zoeken en vervangen.** Terug in het eerste item: Alt+Q, typ `Replace`. Vul bij Find
    `Netherlands` en bij "Replace with" `Holland` en klik "Replace all". Beide plaatsen in de tekst
    veranderen; onder de velden staat "2 replaced. Ctrl+Z restores them.". Het goede antwoord (het vinkje bij A)
    blijft staan. Sluit de zoekbalk met de × ("Close Find").
17. **Ongedaan maken.** Ctrl+Z. Beide wijzigingen gaan in één stap terug naar `Netherlands`. Redo (knop in de werkbalk) zet ze
    weer terug.
18. **Check.** Klik "Check" (rechtsboven). Onderaan opent het paneel Problems: de problemen van het item,
    met erboven het aantal fouten, waarschuwingen en tips. Elk probleem is een knop die naar de plek gaat. Zonder
    problemen staat er "No problems in this item."
19. **Exporteren.** File > "Export for delivery…". Zijn er nog fouten (bijvoorbeeld een kortantwoordvraag
    zonder goed antwoord, of een afbeelding die niet in het pakket zit), dan zie je "Fix these before
    exporting" met een lijst. "Packing list" brengt je naar de paklijst. Los ze op en probeer opnieuw: je kiest dan een bestand
    en bovenaan staat "<naam>.zip is ready for delivery". De zip bevat ook wijzigingen die je nog niet hebt
    bewaard. (Het goede antwoord van een kortantwoordvraag vul je in bij "Accepted answers": klik op het
    kader Answer box, of klik rechts op het tabblad Selection bij "Correct answer" op "Edit…". Met het toetsenbord: ga met Tab of
    de pijltjes naar het kader en druk Enter.)
20. **Afsluiten.** Sluit een tabblad met onbewaarde wijzigingen (× op het tabblad, of Delete op het
    tabblad): de app vraagt "Save changes?" met Save, Don't save en Cancel. In Firefox en Safari (waar de
    app alleen kan downloaden) heet die vraag "Download before closing?", met "Download…", "Close, keep in
    browser" en Cancel. Sluit het browservenster zonder
    te bewaren en open de app opnieuw: op het Start-tabblad staat "Recovered: …" met "Open recovered
    version" en "Discard".

### Nieuw sinds december: tabbladen, ongedaan maken, toegankelijkheid

Deze stappen gaan verder met het pakket "rivers" uit stap 1-12 (twee items, een toets, een plaatje). Ze
gelden voor de webversie en de desktopapp; waar het verschilt, staat het erbij.

21. **Een bestand invoegen en in een eigen tabblad openen.** Maak in een teksteditor een bestand
    `note.xml` met één regel:
    `<p xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0">Extra text.</p>`. Zet in het eerste item de
    cursor op een lege regel en kies Insert > "Insert from file…". Onder "Or import a file from your computer"
    klik je "File to import", kies je `note.xml` en klik je "Import into the package"; er staat "Imported
    fragments/note.xml." en het bestand staat al gekozen. Klik "Include": op de pagina staat de regel
    "Included file: ../fragments/note.xml". Klik erop: rechts staat "Included file", onder "What it shows" de
    tekst "Extra text.", en de knop "Open the included file". Die opent een tabblad "note.xml" met alleen die
    tekst. Typ er ` More.` achter en ga terug naar het item: rechts staat nu "Extra text. More.". Ctrl+Z in het
    tabblad note.xml haalt het weer weg.
22. **Ongedaan maken in het pakket.** Laat het eerste item open in zijn tabblad en ga naar de paklijst
    ("Packing list"). Kies bij de kaart van het plaatje "Delete…". Er staat "1 document uses this picture: …";
    kies "Delete it and take it out of 1 document". Onderaan staat "… deleted and taken out of 1 document.
    Ctrl+Z puts everything back." Het plaatje is ook uit het open item weg. Druk Ctrl+Z in de paklijst: er
    staat "Undone." en het plaatje staat weer in het pakket en op de
    pagina van het item, op dezelfde plek. Probeer ook "Move to a folder…" op het tweede item terwijl de toets
    open is: de toets volgt mee, en Ctrl+Z zet beide terug.
23. **Rechts naar links.** Open (met "Open a file or package…") `choice_multiple_rtl.xml` uit
    `spec/examples/qti-examples/qtiv3-examples/packaging/items/`. De tekst van de vraag loopt van rechts naar
    links; de knoppen en panelen van de editor blijven links-naar-rechts. Een rechts-naar-links-taal voor de
    app zelf (Arabisch, Hebreeuws) staat nog niet in de lijst, omdat er geen vertaling van is. Wie in de
    webversie de spiegeling van de editor wil zien, typt in de console van de browser (F12)
    `document.documentElement.dir = 'rtl'`: het pakketpaneel staat dan rechts, Properties links, en in de
    menubalk gaat pijl-links naar het volgende menu. De pagina zelf blijft de richting van haar tekst volgen.
24. **Alternatieven bij een gedeelde tekst.** Start-tabblad, tegel "Shared text". Typ een zin, bijvoorbeeld
    `Rivers flow to the sea.`, en laat de cursor erin staan. Kies rechts het tabblad Accessibility; onder
    "Alternatives" staat "No alternatives yet." Klik "Add an alternative…": een venster "Alternative for …"
    opent. Kies bij Kind "Simpler wording", typ bij Text `Water goes to the sea.` en klik Add. Het alternatief
    staat nu in de lijst. Ctrl+Z haalt het in één stap weg, Ctrl+Y zet het terug.
25. **Alternatieven bij een pop-up.** In het eerste item: Ctrl+Shift+F, kies bij Where "In a pop-up after
    submitting" en klik "Add feedback". Er staat "Pop-up added under the page." Onder de pagina staat het
    blok "Pop-ups after submitting" met Pop-up 1. Typ bij de tekst `Well done.` en klik "Alternatives for this
    paragraph…": hetzelfde venster als in stap 24. Na Add zegt de statusbalk "Simpler wording added to
    paragraph 1."; wie de knop opnieuw kiest, ziet het onder "Already here". Eén Ctrl+Z in de pop-up haalt het
    weg.
26. **De taal van de app als taal van de vraag.** Kies Edit > "Settings…" (op de Mac: het appmenu) en bij
    "Language of the app" Nederlands. Er staat "Applies the next time you start the editor or reload the
    page." Herlaad de pagina (desktop: start de app opnieuw); de editor is nu Nederlands. Maak met de tegel
    Item een nieuw item en kijk onderaan in het tabblad XML: het item heeft `xml:lang="nl-NL"`. In het
    Engels krijgt een nieuw item `en-GB`. Zet de taal daarna terug op English (of "Same as system").
27. **Export wacht op een to-do.** Maak met het plusje bij het pakket een nieuw Short answer en geef het
    geen goed antwoord. In de marge staat "Give the correct answer." met "Export for delivery waits until it
    is done." Kies File > "Export for delivery…": het venster "Fix these before exporting" zegt "Finish the
    to-do items first: this package cannot be exported while they are open. You can still save the
    package." met de regel "To do: Give the correct answer. — …". Ctrl+S bewaart wel gewoon. Vul het goede
    antwoord in (zie stap 19) en exporteer opnieuw.
28. **Plaatsen met klikken in de preview.** Open `items.zip` uit dezelfde map als in stap 23 (een los
    geopend item laat zijn plaatjes niet zien). Dubbelklik in het pakketpaneel op "Airport Tags" en druk
    Ctrl+F2 (Try it). Klik een label en dan een plek op het plaatje: het label staat daar. Klik het daar nog
    eens: het gaat terug. Slepen is niet nodig. Hetzelfde met "Low-cost Flying": klik twee plekken en ze zijn
    verbonden. Open daarna ook `graphic_gap_match.xml` los (niet uit de zip), met de map `images/` ernaast.
    Desktop: het plaatje en de labels staan in de pagina en in Try it, zonder fouten over ontbrekende
    bestanden. Web: de browser mag niet naast een gekozen bestand lezen; de melding zegt dat en raadt de zip
    of de map aan, en zegt niet dat het bestand er niet naast staat.
29. **Try it met het toetsenbord.** Open in hetzelfde pakket "Richard III (Take 1)" en druk Ctrl+F2. Ga met
    Tab naar een woord en druk
    Spatie: onder de vraag staat "Picked up …". Kies met de pijltjes een gat en zet het woord neer met
    Spatie, Enter of Tab: "… put in Gap 1." (Tab zet het woord dus neer; het gaat niet naar het volgende gat.)
    Een schermlezer noemt het gat daarna "Gap 1: …". Open "Jedi Knights" en druk Ctrl+F2: de schuif gaat met
    de pijltjes, Page Up/Page Down, Home en End. Open "Grand Prix of Bahrain": ook daar pak je met Spatie op
    en zet je neer.
30. **F6 door de balken.** Open opnieuw `hottext.xml` uit stap 13, zodat de importbalk boven het item staat,
    en zet de cursor op de pagina. Druk een paar keer F6: de focus gaat één keer langs elk deel, in de
    volgorde menu en werkbalk, tabbladen, pakketpaneel, importbalk, pagina, Problems (als het open is),
    Properties en statusbalk, en dan weer naar het begin. Shift+F6 gaat terug. Open daarna de toets
    ("New test") en maak het venster smal (ongeveer 900 pixels): de knoppenbalk van de toets ("Add test
    part", "Add section", "Add items…") breekt niet af in twee regels; wat niet past, staat achter "More
    actions". Ook dan stopt F6 één keer bij die balk.

## 3. Wat ik zelf zag toen ik de lijst doorliep

Ik heb stap 1 tot 20 doorlopen (vierde keer op 24 december, op 2bfa9d65) in Chromium via Playwright, tegen de
build met het testgeheugen als bestandssysteem (de bestandsvensters van de browser laten zich niet bedienen),
plus de Firefox/Safari-modus en de Mac-toetsen. De volledige lijst met stappen om na te doen staat in
`docs/team/doorloop-2026-12-24.md` (web en desktop). Het zijn bevindingen, geen fouten die ik heb gerepareerd:

- **Opgelost sinds de derde doorloop:** in stap 4 staat de cursor van een nieuw Short answer-item op de
  tekstregel; Replace all houdt het goede antwoord; Add items werkt in een nog niet bewaard pakket; de toets
  blijft na Ctrl+S in het pakket en opnieuw openen geeft geen tweede tabblad; "This question only (.xml)"
  schrijft het bestand. Het tabblad noemt een item zoals de pakketlijst.
- **Nog open (bij anderen, zie de doorloop):**
  - Na "Open recovered version" heeft het tabblad geen punt; Close package vraagt dan niets en het werk is weg.
  - De toetsopbouw en de statusbalk van een toets volgen een item pas na Ctrl+S in dat item: tot dan "no
    points set", geen totaal bij Test en "No problems" terwijl het item "1 to do" heeft.
  - Met twee pakketten open heten beide tabbladen "Packing list".
  - Een nieuwe tabel geeft meteen drie waarschuwingen (lege kopcellen); dat is bedoeld.
  - De nieuwe kortantwoordvraag heet "Short answer 1": een voorlopige titel die je op het tabblad Item (Title)
    verandert. De bestandsnaam en de identifier blijven bewust staan, omdat toetsen ernaar verwijzen.

Wat goed werkte: een meerkeuzevraag maken en juist markeren, scoring en preview, zoeken en vervangen
met één stap ongedaan maken, een toets met twee items samenstellen, het pakket opslaan en weer openen,
de import van een 2.2-voorbeeld met een duidelijk rapport, en de blokkade bij Export met een leesbare lijst.
