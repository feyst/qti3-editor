# Walkthrough docent, 19 december 2026

Basis: main op 93909e9 (e2e-build, `vite build --mode e2e`). Gespeeld door model-validatie als docent zonder
QTI-kennis. Schermafbeeldingen staan in `docs/team/walkthrough-2026-12-19/`; de namen staan tussen haakjes.

## Wat is gespeeld

Nieuw leeg pakket (File > New > Empty package) met vijf vragen van verschillende soorten, elk met plaatje of
feedback:

| # | Vraag | Plaatje | Feedback |
|---|---|---|---|
| 1 | Multiple choice (3 antwoorden) | bij twee antwoorden | onder de vraag, "goed" |
| 2 | Short answer | in de vraagtekst | onder de vraag, "fout of niet beantwoord" |
| 3 | Dropdown in text | geen (antwoorden kunnen er geen hebben) | geen |
| 4 | Click areas on a picture (rechthoek met de muis getekend) | de vraag zelf | onder de vraag, "goed" |
| 5 | Put in order (4 stappen, Enter voegt een antwoord toe) | geen | pop-up na inzenden |

Daarna een gedeelde tekst (File > New > Shared text, met plaatje), gekoppeld aan items, een toets met twee
secties, "Choose 2 of 3" in sectie A, een sprongregel (na Sea animal, bij sectie A score >= 2 naar sectie B),
Try the test, Preview van vraag 1 met inzenden, Check package, en File > Export for delivery.

Muis: menu's, knoppen, tekenen op het plaatje. Toetsenbord: typen, Tab/Enter in antwoordlijsten, Ctrl+S, Ctrl+Z,
Alt+F, F10, F6, Space in de matrix. Niet alles is toetsenbord-only gedaan.

Niet gedekt: echte bestandsdialogen en echt schijfgebruik (de e2e-build gebruikt een geheugenschijf; plaatjes
zijn met `setInputFiles` gekozen, het opslaan met `nextPick`), WebKit, Tauri. Alleen Chromium headless, 1366x800.

## XSD en ongedaan maken

- Alle XML-bestanden van het opgeslagen pakket zijn XSD-geldig (`spec/tools/validate.mjs`: manifest, 5 items,
  toets, gedeelde tekst: 8 van 8). Niets gevonden dat niet XSD-geldig was.
- Ongedaan maken: Ctrl+Z haalde een toegevoegde sectie en een verwijderde sectie met twee items terug. Het
  verwijderen van een sectie met items vraagt niets, maar is wel terug te draaien. Geen gat gevonden.

## Bevindingen

Ernst: **blokkerend** = de docent komt niet verder of raakt werk kwijt; **hinderlijk** = het lukt, maar met
omweg, verwarring of een melding die niet te begrijpen is; **klein** = taal, uiterlijk, details.

### Blokkerend

**B1. Een gedeelde tekst aan een item koppelen kan niet zolang het item als tabblad openstaat.**
Stap: gedeelde tekst maken, "Use 'Whales and sharks' in other items…". Alle vinkjes zijn grijs, met als enige uitleg
"open in a tab" achter elk item (shared-text-disabled). In het blad "Shared texts and tools" doet Space op een
cel niets en geeft geen melding. Pas na het sluiten van de itemtabbladen werkt het; de cel toont dan
"shows it / differs", en pas na Ctrl+S staat de verwijzing (`qti-assessment-stimulus-ref`) in het item. Een docent
die net vijf vragen heeft gemaakt heeft ze allemaal open. Ook het sluiten is lastig: het kruisje is alleen met
de muis te bedienen (zie K6). Uitleg ontbreekt: "sluit eerst de items".

**B2. Ctrl+S bewaart alleen het actieve tabblad; de rest staat er schoon uit en gaat verloren.**
Stap: titel van vraag 1 ("Mammals") ingevuld, later doorgewerkt in andere items, Ctrl+S. Het tabblad toont dan
geen punt meer, de statusbalk zegt "Saved", maar in "Add items…" staan twee items als "Untitled item"
(qe-item-3.xml en -4.xml) en het blad "Shared texts and tools" toont `item-1` zonder titel. Het
tabblad "Mammals" is gesloten zonder vraag en kwam bij heropenen terug als "Untitled item": de titel was weg.
Pas na Ctrl+S in elk tabblad stonden de titels in het pakket. Een docent verliest titels zonder iets te merken.
Controleer: is een tabblad met een niet-bewaarde titel echt "schoon" (punt), en moet opslaan in een pakket alle
open tabbladen bewaren?

**B3. Feedback "wrong or not answered" bij een korte-antwoordvraag wordt nooit getoond.**
Stap: vraag 2, Item > Feedback…, "Under the question", "Question 1 is wrong or not answered". Het blok komt in
de tekst, maar in de verwerking is geen regel geschreven die `FEEDBACK` zet (XML bekeken: alleen SCORE met
`qti-map-response`). De dialoog belooft "The feedback is written with a rule that shows it". In de marge, een
paar minuten later, staat: 'The outcome "FEEDBACK" is never given a value, so this feedback is never (or always)
shown.' en in de pakketlijst dezelfde melding (feedback-never-shown). De docent kan dit zelf niet oplossen
zonder het Scoring-blad. Bij vraag 1 (multiple choice, goed) en vraag 4 (hotspot, goed) werkte het wel; vraag 1
is in de Preview gecontroleerd. Vraag 5 (pop-up) en "wrong" op andere soorten zijn niet in de Preview geprobeerd.

### Hinderlijk

**H1. Export for delivery schrijft naar het werkbestand en zegt niet waarheen.**
File > Export for delivery… heeft geen bestandsdialoog; de statusbalk zegt "Wrote Packing list for delivery." (noemt
niet het bestand of de map). In de e2e-opzet wordt het pakketbestand zelf (`/Documents/Biology.zip`) beschreven.
Een docent die een aparte levering wil naast het werkbestand krijgt die niet. Dit is mogelijk bedoeld (ADR 0013,
0030, 0051); dan moet de melding het pad noemen. Te beoordelen met echte schijf, niet in de e2e-opzet.

**H2. "Check and save as zip…" op de pakketlijst doet bij openstaande punten niets zichtbaars.**
Het scrolt naar "Not right yet" en meldt niets (check-and-save-zip-no-message). Daarna schreef File > Export for
delivery wel met nog drie waarschuwingen open (gedeelde tekst zonder taal, feedback, een melding). De docent
snapt niet welke punten blokkeren en welke niet.

**H3. Vijf identieke waarschuwingen na het bouwen van een toets.**
"This item uses the file 'qe-item-2.xml', but the package does not list it with this item, so an importer may
not find it." (vijf keer, steeds met "Complete the list of the package"). Eén klik loste ze alle vijf op. Dit
hoort vanzelf te gebeuren zodra items in een toets komen; nu staat het pakket direct na "Add items…" niet goed.

**H4. Meldingen met interne namen.** Direct na het invoegen van een meerkeuzevraag staat een rode fout:
'The template "match_correct" needs a correct answer on RESPONSE.' (mc-jargon-error). Verder:
'This qti-hotspot-interaction has only one answer.', 'The outcome "FEEDBACK"…', "(TEST-04)" en "(TEST-06)" in
de toets-eigenschappen, "SCORE_section-1" in de Try the test-uitkomsten, en in het Preview-logboek
'"RESPONSE_RIGHT" shows: FEEDBACK is RESPONSE_RIGHT.' Een docent zonder QTI-kennis begrijpt geen van deze.

**H5. Foutmelding "No problems in this item." op pakket- en toetspagina's.** Bij Check package (File) staat in het
Problems-paneel "No problems in this item.", terwijl de pakketlijst "Not right yet (7)" toont en de statusbalk
"No problems". Drie plekken, drie antwoorden.

**H6. Een nieuwe gedeelde tekst opent als overzichtsblad, niet als tekst.** File > New > Shared text opent "Shared
texts and tools" (matrix van items en tools); de tekst zelf opent alleen via de boom (dubbelklik). De tab heet
"New shared text" en blijft zo na het wijzigen van de titel naar "Whales and sharks" (boom en paneel volgen
wel); de identifier blijft `new-shared-text`; de taal staat op "Not set" terwijl de items "English (UK)" hebben,
met als gevolg een waarschuwing in de pakketlijst (geen xml:lang).

**H7. Antwoordplaatjes zijn in de editor niet te zien.** Bij een meerkeuzeantwoord staat alleen "Picture: A dolphin"
met knoppen; in de Preview staat het plaatje op volle grootte (240x160), zonder maatkeuze en tot over de tekst
heen (answer-pictures-not-shown). In de tekst zelf zijn plaatjes wel zichtbaar. Geen Word-gevoel.

**H8. Een item blijft "Untitled item" tot je de titel in het tabblad Item van het paneel vindt.** Geen vraag naar een
naam bij het eerste opslaan van een item in een pakket; in "Add items…" en de boom staan dan meerdere
"Untitled item". De LOM-titel in het manifest is leeg (`<lom:title><lom:string language="en-GB"/></lom:title>`
bij alle vijf de items), ook met een titel op het item. XSD-geldig, maar een importer toont geen titel.

**H9. De sprongregel kan nooit waar worden en dat staat er niet.** In de dialoog (jump-dialog) is de eerste keuze
"the score of Section A" (geen "score van dit item"); de standaardwaarde "less than 1, go to Item Mammals"
springt naar het volgende item. Ik koos "score van sectie A is at least 2 → sectie B" na het eerste van drie items
(choose 2 of 3): na één item is de sectiescore hoogstens 1, dus de regel springt nooit (Try the test: "did not
jump"). Geen waarschuwing. De tekst "Section Section B" bevat het woord twee keer.

**H10. De problemenlijst loopt achter.** Bij vraag 5 stonden drie "This answer is empty"-waarschuwingen terwijl alle
antwoorden al getypt waren; ze verdwenen pas na het verlaten van het veld. Een docent die het ziet, gaat zoeken
naar een fout die er niet is.

**H11. Een plaatje in een alinea laat veel wit boven de tekst** (plaatje staat op de tekstlijn, de tekst eronder).
In de gedeelde tekst en in vraag 2 wordt dat zichtbaar (shared-text-opened).

### Klein

- K1. De Start-tegels "Shared text" en "Empty package" zijn uitgegrijsd met "Not built yet", terwijl File > New ze beide
  aanbiedt en ze werken (start-tiles-not-built).
- K2. Pakketpagina van een leeg pakket (empty-package-page): de tekst begint met ". Everything that goes into the zip…"
  (lege pakketnaam), het tabblad heet "Packing list" en de kop "Package", en er staat een "Arrival report" voor een
  pakket dat net is gemaakt. De statusbalk zegt "Item 1 of 1" zonder documenten.
- K3. In het Selectie-paneel van de matrix staat bij een cel ", New shared text: does not show it" (komma vooraan door een
  lege naam); "differs" achter "shows it" wordt nergens uitgelegd.
- K4. Dropdown in text: elke optie heeft een knop "Picture" terwijl de tekst eronder zegt dat opties geen plaatje kunnen
  hebben. Short answer: het pop-over bevat "Type an answer / Submit / Fill in the correct answer", Preview-knoppen
  in het auteurspaneel.
- K5. "Add items…" zet de items in pakketvolgorde, niet in de volgorde van aanvinken; de boom sorteert alfabetisch.
- K6. Het sluitkruisje van een tabblad is alleen met de muis te bedienen (aria-hidden); Ctrl+W doet niets in de
  webversie (de browser houdt die toets). Via File > Close document kan het wel.
- K7. Een lege `<p/>` achter elk feedbackblok in de uitvoer.
- K8. De toolbar-knop Preview is bij een toets en bij een pakketpagina uitgegrijsd; de proefrun zit alleen in het zijpaneel
  "Try the test". Dat is te vinden, maar niet vanzelfsprekend.
- K9. Als je de eerste keer Ctrl+S in een leeg pakket drukt komt een "Save package"-dialoog met "Name: Package". Een naam
  als "Package" is geen goede standaard voor een docent.

## Wat goed ging

Typen en Enter in antwoordlijsten, een rechthoek tekenen op een plaatje met de muis, "Choose some of the 3", de
sprongregel-dialoog met "Reads as" en "Skips: 2 items", Try the test (met route en uitkomsten), Preview met
inzenden en feedback voor vraag 1, bestandsnaamverdubbeling (`shark.png` bleef staan, tweede werd `shark-2.png`),
Ctrl+Z op sectieniveau. De Alt+F, F10 en F6 bereikten menu en gebieden zonder dat de focus verloren ging.

## Aanbeveling voor de volgorde

1. B2 en B1 (werk kwijt, en de gedeelde tekst is niet te koppelen).
2. B3 (feedback wordt niet getoond; of de dialoog aanpassen of de regel schrijven).
3. H3, H5, H2, H1 (pakketafwerking en export in het zicht van de gebruiker).
4. H4 (jargon) als lijst met formuleringen voor de ontwerper of spec-analist.
