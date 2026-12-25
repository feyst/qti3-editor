# Doorloop docs/testen.md stap 21-30, 25 december 2026 (batch 43, 4dff9b70)

H = moet opgelost zijn vóór de gebruikerstest, M = hinderlijk, L = klein. Niets in de app is gerepareerd.
Alleen testen.md is aangepast aan wat de app doet; zie "Aangepast in testen.md".

Uitgevoerd door ontwerper-b, in twee opstellingen.

**Web**
- Build: `vite build --mode e2e` van 4dff9b70.
- Browser: headless Chromium op 1280x800, met de hand bestuurd per stap via CDP. Het testgeheugen speelt
  het bestandssysteem.
- Bestanden kiezen: de bestandsvensters zijn beantwoord met `nextPick`. Het invoegvenster van stap 21
  gebruikt een `<input type=file>`; dat bestand ging via de file chooser van Playwright.

**Desktop**
- Build: `tauri build --debug --no-bundle` van 4dff9b70, Linux (WebKitGTK).
- Draaiomgeving: `xvfb-run` op 1280x800, zonder windowmanager, met tauri-driver en de harness van
  `apps/desktop/smoke`. Elke sessie had een eigen tijdelijke HOME.
- Besturing: alle klikken en toetsen zijn echte X-events via xdotool. De Open- en Export-vensters zijn
  systeemvensters en ook met xdotool bediend.
- Uitzondering: het bestandsveld van "Insert from file" opent onder WebDriver geen systeemvenster. Daar
  ging het pad via WebDriver rechtstreeks in het veld.

Het pakket "rivers" is nagemaakt zoals het na stap 1-12 is:
- twee items, waarvan het eerste een plaatje heeft;
- een toets met beide items;
- `media/river.png`.

Plaatjes staan in `doorloop-2026-12-25c/`.

## H

**H1 (stap 28, web en desktop) Een los geopend item laat zijn plaatjes niet zien.**

Wat ik deed: "Open a file or package…" > `graphic_gap_match.xml`; de map `images/` staat ernaast.

Op de desktop:
- de preview toont een leeg kader met een vraagteken;
- de statusbalk zegt "7 errors": 'This refers to the file "images/CBG.png", which is not next to this file.
  Put it there, or choose another one.'

Die bestanden staan er wel. De melding klopt dus niet, en de docent kan niets doen
(`desktop-28-los-item-zonder-plaatjes.jpg`).

In de webversie gebeurt hetzelfde (`web-28-los-item-zonder-plaatjes.jpg`). Daar is het te verwachten, omdat
de browser niet naast een gekozen bestand mag lezen; de melding "Put it there" helpt daar ook niet.

Via `items.zip` uit dezelfde map werkt stap 28 wel, op beide platformen. testen.md stap 28 en 29 openen
daarom nu `items.zip`.

Voorstel:
- desktop: de media naast een los geopend item lezen, zoals bij een map;
- web: een melding die zegt dat de browser losse bestanden niet naast elkaar ziet en dat een zip of map wel
  werkt.

## M

**M1 (stap 21) Het venster belooft iets anders dan de pagina laat zien.**
- Het venster "Insert from file" zegt: "The included file is shown here as if it were part of this text."
- Op de pagina staat daarna alleen de regel "Included file: ../fragments/note.xml". De tekst zelf staat
  alleen rechts onder "What it shows" (`web-21-include-op-pagina.jpg`).
- Dat de inhoud niet op de pagina komt, is zo ontworpen (ADR 0019, `includeView` in `nodeViews.ts`).
- Voorstel: de zin in het venster aanpassen. Of de tekst op de pagina tonen, grijs en niet te bewerken; dat
  sluit beter aan bij Word (een ingevoegd veld toont zijn resultaat).

**M2 (stap 21) Het tabblad van een ingevoegd bestand praat als een gedeelde tekst.**

Het tabblad "note.xml" (`web-21-tabblad-note.jpg`) toont:
- bovenaan: "No item uses this shared text yet. Use it in items from Shared texts and tools (Ctrl+Shift+K).
  Students read this text next to the items that use it." Het bestand wordt wel gebruikt (door "Which river
  is longest"), en het is geen gedeelde tekst;
- rechts het tabblad "Shared text";
- in de statusbalk "Item 3 of 3".

Verder staat de balk tegen de linkerrand, zonder marge. Web en desktop zijn gelijk.

**M3 (stap 25) In een pop-up werkt het tabblad Accessibility op de verkeerde alinea.**
- De cursor staat in "Well done." van Pop-up 1, en die alinea heeft al een alternatief (het staat in de XML
  als `data-catalog-idref`).
- Toch zegt Accessibility > Alternatives: "Alternatives for paragraph 1 · No alternatives yet."
  (`web-25-popup-geen-alternatief.jpg`).
- "Add an alternative…" opent daar het venster voor "Which river is longest?", de eerste alinea van het
  item, en niet voor de pop-up.
- De knop "Alternatives for this paragraph…" onder de pop-up werkt wel goed: die toont het alternatief
  onder "Already here".
- Voorstel: Accessibility volgt de cursor ook in de editor van de pop-up, of zegt dat die knop onder de
  pop-up zit.

Web en desktop zijn gelijk.

**M4 (stap 30) F6 komt in de balk bovenaan uit op "Skip to document".**

De ronde is: pagina → Properties → statusbalk → **"Skip to document"** → tabbladen → pakketpaneel →
importbalk → pagina.
- De eerste stop in de bovenste balk is de skip-link. Die verschijnt over File en Edit heen
  (`web-30-f6-skiplink.jpg`).
- Pas twee keer Tab verder staat de focus op File. Een schermlezer hoort "Skip to document, link" waar
  "File, menu" hoort.
- Heeft de balk al eerder de focus gehad, dan gaat F6 wel naar File (de balk onthoudt zijn laatste
  focus).
- Shift+F6 gaat netjes terug.

Web en desktop zijn gelijk.

**M5 (stap 30) De knoppenbalk van de toets breekt bij gewone breedtes in twee regels.**
- Bij 1280 (web en desktop), 1200 en 1100 pixels breed, met beide zijpanelen open, staan "Show settings" en
  "⋯" op een tweede regel (`web-30-toetsbalk-1280.jpg`, `desktop-30-toetsbalk-1280.jpg`).
- Bij 900 en 1000 pixels gaan de zijpanelen dicht en past de balk op één regel. Bij 1366 past hij ook.
- De overloop naar "More actions" werkt dus bij smal, maar niet bij 1100-1280. Dat zijn juist de gewone
  laptopbreedtes.
- Bij 900 pixels breekt wel de bovenste werkbalk van de app: "Check" en "Preview" staan op een tweede regel.

**M6 (stap 30) F6 stopt niet bij de knoppenbalk van de toets.**
- In de toets is de ronde: outline → Properties → statusbalk → menu → tabbladen → pakketpaneel → outline.
- De balk "Add test part, Add section, …" is geen stop, bij geen enkele breedte, op web en desktop.
- testen.md zegt dat F6 er één keer stopt. Er is ook geen e2e die dat vraagt.

**M7 (stap 22) "Move to a folder…" zet de focus niet in het veld.**
- Na de klik op "Move to a folder…" verschijnt het veld Folder, maar de focus blijft op de knop.
- Tab gaat eerst naar "Delete… Del" en pas daarna naar het veld.
- Wie meteen typt, typt nergens in. Ctrl+A selecteerde op de desktop de hele pagina.
- Voorstel: de focus in het veld, met de tekst geselecteerd. Dat doet Rename (F2) ook.

**M8 (stap 29) Een gat noemt het woord al voordat het erin staat.**
- Pak "winter" op met Spatie en ga met Tab naar het eerste gat.
- De naam van het gat is dan al "Gap 1: winter", terwijl het gat nog leeg is ("Gap 1, empty" vlak ervoor).
- Een schermlezer zegt dus dat winter er al in staat. Pas na Spatie volgt "winter put in Gap 1.".
- Voorstel: "Gap 1, empty" laten staan tot het woord erin staat, of "Gap 1, empty. Space puts winter here."
  Ter beoordeling door toegankelijkheid.

Web en desktop zijn gelijk.

## L

- **L1 (stap 22)** Ctrl+Z in de paklijst zegt "Undone." en niet "Undone: a change made in the packing
  list." De lange tekst komt alleen als je terugdraait vanuit Shared texts and tools. testen.md is
  aangepast.
- **L2 (stap 24 en 25)** Het venster heeft "Add", geen "OK". testen.md is aangepast.
- **L3 (stap 24, 21)** Accessibility en Selection zeggen "Paragraph · Item text", ook in een gedeelde tekst
  en in note.xml.
- **L4 (stap 23, met de editor gespiegeld)** Het pad onder de pakketnaam staat als
  "Documents/…/choice_multiple_rtl.xml/": de schuine streep belandt achteraan. De teller wordt "of 1 1"
  (`web-23-gespiegeld.jpg`). Een pad en "1 of 1" horen in een eigen links-naar-rechts-stuk (`<bdi>` of
  `dir="ltr"`).
- **L5 (stap 23)** Bij rij A en D (goed antwoord) is het tekstveld smaller dan bij de andere rijen, omdat
  "Mark correct ✓" breder is. De knoppen springen daardoor heen en weer.
- **L6 (stap 27, 28)** De melding van Export for delivery blijft staan.
  - Ze staat boven elk tabblad dat je daarna opent, ook in een ander pakket: "delivery.zip is ready for
    delivery… Show in folder / OK".
  - Op de desktop is "Show in folder" daardoor ook een F6-stop in de toets en in hottext.
- **L7 (stap 28-29)** In het pakketpaneel springt een titel die over twee regels gaat naar links, zoals
  "Mexican President with adaptive feedback" en "Example 3 - Using feedbackBlock…". Web en desktop zijn
  gelijk.
- **L8 (stap 29, order)** In een geplaatst antwoord staat het sleepicoon over de eerste letter
  ("▦Rubens").
- **L9 (stap 30)** F6 naar de tabbladen komt uit op "Start" en niet op het actieve tabblad.
- **L10 (desktop)** De titelbalk blijft "[Compatibility Mode]" zeggen na Ctrl+S, terwijl het pakket dan als
  3.0.1 is opgeslagen.
- **L11 (buiten de stappen)** Een los fragment openen, zoals note.xml met alleen een `<p>`, geeft een tabblad
  "Packing list · note" met "The package cannot be read, so the packing list cannot show it." Daaronder staan
  "No problems" en "Saved". Beter is een melding dat dit geen item of pakket is.
- **L12 (stap 25)** Het tekstvak "Text, one paragraph per line" van een pop-up is ongeveer 300 pixels hoog,
  ook met één regel tekst.

## In orde

- **Stap 21:**
  - het bestand importeren ("Imported fragments/note.xml.") en invoegen;
  - "Open the included file" opent het tabblad note.xml met alleen die tekst;
  - " More." typen werkt meteen door in "What it shows" van het item;
  - één Ctrl+Z in note.xml haalt het weg.
- **Stap 22:**
  - de bevestiging "1 document uses this picture: Which river is longest. … Delete it and take it out of 1
    document";
  - daarna "river.png deleted and taken out of 1 document. Ctrl+Z puts everything back.";
  - het plaatje is ook weg uit het open item;
  - Ctrl+Z in de paklijst zet het terug, in het item op dezelfde plek (tussen de vraagregel en het ingevoegde
    bestand);
  - "Move to a folder…" geo met de toets open: de toets volgt mee ("Every item that uses it follows."), en
    Ctrl+Z zet beide terug.
- **Stap 23:**
  - de vraag en de antwoorden lopen van rechts naar links, de editor blijft links-naar-rechts;
  - met `dir='rtl'` staan het pakketpaneel rechts en Properties links;
  - pijl-links vanuit File opent Edit.
- **Stap 24:**
  - "No alternatives yet.";
  - het venster "Alternative for paragraph 1" met Kind (16 soorten) en Simpler wording, en een veld Text;
  - het alternatief staat daarna in de lijst;
  - de focus gaat terug naar de tekst;
  - Ctrl+Z haalt het in één stap weg, Ctrl+Y zet het terug.
- **Stap 25:**
  - "Pop-up added under the page." en het blok "Pop-ups after submitting";
  - "Alternatives for this paragraph…" werkt;
  - één Ctrl+Z ("Undone: a change outside the text (settings, scoring or catalog).") haalt het weg;
  - het opgeslagen item heeft `qti-catalog` en `data-catalog-idref` op de `<p>` van de pop-up.
- **Stap 26:**
  - "Applies the next time you start the editor or reload the page.";
  - na herladen (web) of opnieuw starten (desktop) staat de editor in het Nederlands;
  - een nieuw item heeft `xml:lang="nl-NL"`, en na terugzetten `en-GB`.
- **Stap 27:**
  - "1 to do", en onder Why: "Export for delivery waits until it is done.";
  - "Fix these before exporting" met precies de tekst uit testen.md;
  - Ctrl+S bewaart;
  - na `Amsterdam` exporteert hij. Web: "Wrote delivery.zip for delivery to /Documents/delivery.zip."
  - Een export naar de naam van een open bestand weigert hij netjes: "…is the file of a package that is
    open. An export is always a new file".
- **Stap 28 (via items.zip):**
  - label klikken, dan een plek: het label staat erop (`GLA A`);
  - nog eens klikken: het gaat terug;
  - graphic associate: twee klikken geven een lijn (`A B`).
- **Stap 29:**
  - "Picked up winter." en "winter put in Gap 1.";
  - de slider gaat met pijlen per 1, Page Up/Down per 10, Home 0 en End 100;
  - order: "Picked up Rubens Barrichello." en "Rubens Barrichello put in Position 1.".
- **Stap 30:**
  - de importbalk is één stop ("Show details");
  - Shift+F6 gaat terug.

## Niet beoordeeld

- **Echte schermlezer:** niet gebruikt. Wat een schermlezer zegt, is afgeleid uit de namen van de velden en de
  live-regio's.
- **Snel typen op de desktop:** bij de eerste poging viel een deel van de getypte tekst weg ("Rivers flow to"
  in plaats van de hele zin). Dat gebeurde vlak na het openen van een nieuwe gedeelde tekst, met xdotool op
  40 ms per teken. Met 90-120 ms ging het goed. Ik heb het niet verder uitgezocht; het kan aan Xvfb liggen.
- **"Alternatives for this paragraph…" op de desktop:** de eerste klik opende het venster niet, de tweede
  wel. Eén keer gezien, niet herhaald.
- **Export op de desktop:** gaf `delivery.zip.zip`. Dat komt door de harness: GTK selecteert alleen "rivers"
  van de voorgestelde naam, en het getypte pad kwam daarvoor in de plaats. Dit is geen fout van de app.
- **Herladen met niet-opgeslagen werk (stap 26, web):** headless Chromium toonde geen vraag bij het herladen.
  Dat zegt niets over een echte browser.
- **De webversie in Firefox en Safari:** niet doorlopen.

## Aangepast in testen.md

- **Stap 21:**
  - de knoppen "File to import" en "Import into the package";
  - het bestand staat al gekozen;
  - op de pagina staat de regel "Included file: …", en de tekst staat rechts onder "What it shows".
- **Stap 22:** "Undone." in de paklijst.
- **Stap 24-25:** "Add" in plaats van "OK"; in stap 25 staat het alternatief bij het opnieuw openen onder
  "Already here".
- **Stap 28-29:** `items.zip` openen en de items in het pakketpaneel kiezen, met hun titels. Een los geopend
  item laat zijn plaatjes niet zien (H1).
