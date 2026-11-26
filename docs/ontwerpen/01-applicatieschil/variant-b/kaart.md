# Kaart — waar zit wat (variant B, "Word met weergaven")

Per functiegroep uit de brief staat hier waar die zit:

- **menu**: het pad in de menubalk;
- **werkbalk**: de knop in de werkbalk;
- **paneel**: het paneel of de tab;
- **weergave**: Page, Structure, XML of Preview, onder *View* en in de statusbalk;
- **dialoog**.

De kolom "Ontwerp" noemt de stap die het scherm zelf uitwerkt. De schil legt alleen de
plek vast.

Twee dingen gelden voor elke rij:

- **Zoeken naar opdrachten** (`Alt+Q` op Windows/Linux, *Help › Search* op macOS) vindt
  elke opdracht en elke eigenschap, ook op de QTI-naam. Een zoekopdracht op `max-choices`
  springt naar *Maximum answers*.
- Met ***View › Show QTI names*** staan de QTI-element- en -attribuutnamen naast elk veld en
  in elk menu waar ze van toepassing zijn.

## De schil zelf

| Functie | Plek |
|---|---|
| Nieuw item, stimulus, toets of pakket | *File › New ›* · tab *Start* · `+` in de kop van het paneel Package |
| Openen (.zip, pakketmap, los .xml) | *File › Open…* / *Open package folder…* (desktop en Chromium) · *Start › Open* · bestand op het venster slepen (web) |
| Recent | *File › Open recent* · *Start › Recent* (Chromium: handles in IndexedDB; Firefox/Safari: *Start › Kept in this browser*) |
| Opslaan | *File › Save* (`Ctrl/⌘+S`) · werkbalk. In Firefox/Safari heet dezelfde opdracht *Download package (.zip)*, met een downloadicoon. |
| Opslaan als / exporteren | *File › Save as…* · *File › Export › Package as .zip… / This item as XML…* |
| Onopgeslagen wijzigingen | Een stip in de documenttab, `•` in de venstertitel (macOS: "— Edited") en de statusbalk. Bij sluiten de dialoog *Save changes?* met knoppen in de volgorde van het platform. |
| Herstel na een crash | Automatisch concept (desktop: app-data; web: OPFS/IndexedDB). Na een herstart bovenaan *Start*: "Recovered: …" met *Open recovered version* / *Discard*. |
| Documenten | Documenttabs onder de werkbalk. Eén pakket per venster. Een tweede pakket opent in een nieuw venster: *File › New window* (macOS: *Window › New window*). Op het web is dat een nieuw browsertabblad. |
| Pakketinhoud | Linkerpaneel *Package*: Items, Stimuli, Tests, Media en *Package properties*, met daarboven de opslagplek ("Documents\Biology\…", "Kept in this browser"). |
| Los item (.xml zonder pakket) | Opent in een tab. Het paneel Package toont dan "Single item — not in a package" met de knop *Add to a package…*. Opslaan schrijft terug naar dezelfde .xml (desktop en Chromium). |
| Weergaven | *View › Page / Structure / XML / Preview as student* · de knoppen rechts in de statusbalk · `Ctrl+Alt+1/2/3` en `Ctrl+F2` (⌥⌘1/2/3, ⌘F2) |
| Panelen | *View › Panels › Package, Properties, Problems, Outline*. Elk paneel heeft een sluitknop. Breedte wordt per gebruiker onthouden. |
| Validatie | *Item › Check item* (`F7`) · werkbalk *Check* · `F8` / `Shift+F8` voor volgend en vorig probleem · tellers in de statusbalk · paneel *Problems* (staat standaard dicht en opent bij F7, F8 of een klik op een teller) |
| Pakket controleren | *File › Check package* (alle documenten, manifest, verwijzingen) |
| Instellingen | *Edit › Settings…* (`Ctrl+,`) · macOS: *QTI Editor › Settings…* (`⌘,`) |
| Help | *Help › QTI Editor help* (`F1`, `⌘?`) · *Help › Keyboard shortcuts* · *Help › QTI 3 specification* · *Help › About* (macOS: in het app-menu) |
| Thema, QTI-namen | *View › Theme* · *View › Show QTI names* |

## Functiegroepen uit de brief

| Functiegroep | Waar | Ontwerp |
|---|---|---|
| **Item-inhoud en opmaak** | Typen op de *Page*. Werkbalk: alineastijl, B, I, U, lijst. *Format ›* Bold … Superscript, *Paragraph style*, *Language of selection…* (`xml:lang`). Eigenschappen van tekst: *Properties › Paragraph*. | 2 |
| **Media** (afbeelding, audio, video) | *Insert › Picture… / Audio or video…* · werkbalk (afbeelding). Bestanden komen in *Package › Media*. Eigenschappen (alt-tekst, afmetingen) in *Properties*. | 2 |
| **MathML** | *Insert › Equation* (`Alt+=`, zoals in Word) · werkbalk √x | 2 |
| **Tabellen** | *Insert › Table…* · werkbalk · *Properties › Table* (kopcellen, `scope`, bijschrift) | 2 |
| **Alle interacties (22) en PCI** | De werkbalk *Insert question ▾* heeft de zes meest gebruikte plus *All question types…*. *Insert ›* heeft Multiple choice, Short answer, Dropdown in text en *All question types…* (dialoog met alle 22, gegroepeerd in Choose, Type, Order and match, On a picture, Other en Custom, met *Portable custom interaction (PCI)…*). Eigenschappen in *Properties* (volgt de selectie). Elk attribuut zit onder *More options*. | 3 |
| **Response-declaraties** | Ontstaan vanzelf bij het invoegen van een vraag; de naam staat onder *Properties › More options › Answer name*. Volledig in *Structure › Variables* (cardinaliteit, basistype, correct response, mapping, area mapping) en via *Item › Advanced › Variables*. | 4 |
| **Outcome-declaraties** | `SCORE` (en `MAXSCORE`) ontstaan vanzelf. Volledig in *Structure › Variables*: normal-min/max, mastery-value, external-scored, view, interpretation, lookup tables. | 4 |
| **Context-declaraties** | *Structure › Variables › Context* · *Item › Advanced › Variables* | 4 |
| **Scoring: templates** | Gewoon pad: *Properties › Scoring* (Correct answer, Points) en *Mark correct* op de pagina. Templatekeuze (match_correct, map_response, map_response_point): *Structure › Response processing › Scoring rule* · *Item › Scoring…* | 4 |
| **Scoring: vrije response processing** | *Structure › Response processing › Scoring rule › Custom rules…* opent de visuele regeleditor (volledige expressietaal; ook `qti-response-processing-fragment`). Menu: *Item › Advanced › Response processing*. | 4 |
| **Feedback: modal** | *Insert › Feedback › Feedback after answering* · *Item › Feedback…* · *Structure › Feedback after answering* | 5 |
| **Feedback: block en inline** | *Insert › Feedback › Feedback block / Inline feedback*. Op de pagina zijn het objecten met een tabje, net als vragen. Koppeling aan een outcome: *Properties*. | 5 |
| **Template-variabelen** | *Structure › Variables › Template* · *Item › Advanced › Variables* | 6 |
| **Template processing** | *Structure › Template processing* · *Item › Advanced › Template processing* | 6 |
| **Template-inhoud en printed variables** | *Insert › Template content › Template block / Template inline / Printed variable* | 6 |
| **Rubric blocks** | *Insert › Instructions for… (rubric block)*. View (candidate, scorer, author, …) en use in *Properties*. | 2/8 |
| **Toegankelijkheid** | Rechterpaneel, tab *Accessibility*, voor de selectie en het item: alt-tekst, taal, ARIA-label/-beschrijving, controles. *Item › Accessibility…* | 7 |
| **ARIA** | *Format › Screen-reader label…* · *Properties › Accessibility* | 7 |
| **SSML** | *Format › Speech › Pronounce as… / Pause / Emphasis*: zowel `ssml:*`-elementen als `data-ssml` | 7 |
| **Catalog** | *Structure › Catalog* · *Item › Advanced › Catalog* · tab *Accessibility* (kaarten per inhoud) | 7 |
| **Stylesheets** | *Structure › Stylesheets* · *Item › Advanced › Stylesheets* (koppelen en ontkoppelen; bestanden in *Package › Media*) | 2 |
| **Shared-vocabulary-klassen** | *Format › Style classes…* (een kiezer met de `qti-*`-klassen per categorie: layout, align, …) · *Properties › More options › Style classes* | 2 |
| **XInclude** | Blijft bij openen en opslaan behouden. Getoond als een gekoppeld blok met tabje "Included"; *Properties* toont de bron. | 2 |
| **Stimuli** | *File › New › Stimulus* · *Package › Stimuli*. Een stimulus opent als eigen tab met dezelfde *Page*-weergave. Koppelen aan een item: *Insert › Shared stimulus…* (`qti-assessment-stimulus-ref`). | 9 |
| **Companion materials** | *Insert › Tool for students › Calculator / Ruler / Protractor / Other material…* · *Structure › Companion materials* · *Item › Advanced › Companion materials* | 9 |
| **Toets-samensteller** | *File › New › Test* · *Package › Tests*. Een toets opent als tab met de weergave *Outline* (standaard), *Structure*, *XML* en *Preview*. Het menu *Item* heet bij een actieve toets ***Test*** (zie hieronder). | 8 |
| **Metadata** | Item: *Item › Metadata…* (tab *Item*, sectie Metadata: QTI-metadata en LOM). Pakket: *File › Package properties…* (manifest-metadata, LOM, CASE, AfA DRD). In *Structure › Metadata*. | 10 |
| **Pakket importeren** | *File › Open…* (.zip of map) · *File › Import into package › Items, stimuli or media…* · slepen op het paneel Package. *QTI 2.x* staat in het menu, maar is uitgeschakeld (later, ADR 0001). | 10 |
| **Pakket exporteren** | *File › Save* (desktop en Chromium schrijven terug) · *File › Export › Package as .zip…* · Firefox/Safari: *File › Download package (.zip)* | 10 |
| **Manifest** (resources, afhankelijkheden, bestanden) | *File › Package properties…* · *Package › Package properties*. Afhankelijkheden worden bijgehouden; de lijst is te bekijken en te corrigeren. | 10 |
| **XML-weergave** | *View › XML* (`Ctrl+Alt+3`). **Alleen-lezen**, met syntaxkleuring; de selectie op de pagina wordt in de XML gemarkeerd; *Copy*. Bewerken alleen per element: *Edit › Edit XML of selection…* opent een dialoog die tegen het schema valideert. Ongeldige XML kan niet worden toegepast. | 2/11 |
| **Preview** | *View › Preview as student* (`Ctrl+F2`) · werkbalk · statusbalk. Wisselt in dezelfde tab; `Esc` gaat terug. Je kunt antwoorden en *Check answer* toont de score met details (`RESPONSE`, `SCORE`). | 11 |
| **Instellingen** | *Edit › Settings…* / *QTI Editor › Settings…*: taal van de interface, thema, interval van het automatische concept, standaardtaal voor items, QTI-namen | 1 |
| **Help** | *Help ›* zie boven. Contexthulp: `F1` op een veld opent de helppagina van dat veld. | 1 |

## Item-attributen

Deze attributen staan in *Properties*, tab *Item*, en in *Structure › Item*:

- `title`. Standaard de bestandsnaam bij de eerste keer opslaan; daarna los aan te passen.
- `label`, `xml:lang`, `adaptive`, `time-dependent`, `tool-name` en `tool-version`. De
  laatste twee vult de editor zelf in; ze zijn te overschrijven.

## Menu *Test* (alleen als een toets actief is)

Het menu *Test* staat op dezelfde plek als *Item*. Er staat steeds één van de twee, net als
contextuele menu's in Word en in macOS-apps.

| Onderdeel | Menupad |
|---|---|
| Testparts | *Test › Add test part* · navigation-mode en submission-mode in *Properties* |
| Secties (genest, visible, keep-together) | *Test › Add section* · slepen in *Outline* · *Properties* |
| Item- en sectieverwijzingen (categorieën, weights, variable-mapping, template-defaults) | *Test › Add items…* (kiezen uit het pakket) · *Properties* van de verwijzing |
| Selectie en ordening (ook adaptive selection) | *Test › Selection and order…* · *Properties* van de sectie |
| Tijdslimieten | *Test › Time limits…* · *Properties* |
| Item-session-control | *Test › Attempts and review…* · *Properties* |
| Branching en precondities | *Test › Rules › Branching / Preconditions* |
| Outcome processing | *Test › Scoring…* (templates en regeleditor, zoals bij items) · *Structure › Outcome processing* |
| Test-feedback | *Test › Feedback…* |
| Rubric blocks, stylesheets en declaraties op toetsniveau | *Insert ›* (rubric) · *Structure* |
| Toets controleren | *Test › Check test* (`F7`) |

## Weergave *Structure* (voor experts)

Deze boom heeft voor elk item dezelfde vaste onderdelen:

- *Item*
- *Variables* (response, outcome, template, context)
- *Item text* (springt naar Page)
- *Response processing*
- *Template processing*
- *Feedback after answering*
- *Stylesheets*
- *Catalog*
- *Companion materials*
- *Metadata*

Een leeg onderdeel heet "— none" en heeft de knop *Add…*. Zo is elk element van
`qti-assessment-item` zichtbaar, ook wanneer het ontbreekt. Een onderdeel dat de editor niet
kent maar dat wel geldig is, verschijnt hier als "Kept as is" en blijft behouden (lossless,
ADR 0002).
